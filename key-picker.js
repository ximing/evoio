import { hexCode, holdActions, keyGroups, shortcutCode, shortcutModifiers, splitShortcut, splitTapHold, tapHoldCode } from "./keymap-catalog.js";

export function mountKeyPicker(container, { catalog, filters, currentValue, onChoose, readKey }) {
  container.innerHTML = `
    <div class="map-kind" role="group" aria-label="输出类型">
      <button type="button" id="pickAction" aria-controls="actionPicker">按键或功能</button>
      <button type="button" id="pickShortcut" aria-controls="shortcutPicker">组合快捷键</button>
      <button type="button" id="pickTapHold" aria-controls="tapHoldPicker">轻点 / 长按</button>
    </div>
    <div id="actionPicker"><div class="map-picker-head">
      <input type="search" id="codeFind" aria-label="搜索全部功能或键码" placeholder="搜索中文、键名或键码">
      <button type="button" id="recordKey" aria-pressed="false">录入单键</button></div>
    <p id="recordHint" class="map-inline-note" role="status"></p>
    <div class="map-groups" role="group" aria-label="功能分类"></div>
    <div class="map-options" role="group" aria-label="可分配的功能"></div>
    <p id="mapResults" class="map-inline-note" role="status"></p></div>
    <div id="shortcutPicker">
      <p class="shortcut-instruction">按一次实体键，同时发送选中的修饰键和主键。</p>
      <fieldset class="shortcut-mods"><legend>修饰键 <small>可多选</small></legend><div id="shortcutMods"></div></fieldset>
      <div class="shortcut-fields"><label>主键<select id="shortcutKey"></select></label>
        <label>修饰键位置<select id="shortcutSide"><option value="left">左侧</option><option value="right">右侧</option></select></label></div>
      <div class="shortcut-result"><output id="shortcutOutput" aria-live="polite"></output>
        <button type="button" id="stageShortcut">加入改键草稿</button></div>
    </div>
    <div id="tapHoldPicker">
      <div class="shortcut-fields"><label>轻点发送<select id="tapKey"></select></label>
        <label>长按执行<select id="holdAction"></select></label></div>
      <div class="shortcut-result"><output id="tapHoldOutput" aria-live="polite"></output>
        <button type="button" id="stageTapHold">加入改键草稿</button></div>
    </div>`;
  const search = container.querySelector("#codeFind");
  const groups = container.querySelector(".map-groups");
  const options = container.querySelector(".map-options");
  const status = container.querySelector("#mapResults");
  const record = container.querySelector("#recordKey");
  const hint = container.querySelector("#recordHint");
  let recording = false;
  let heldModifier = null;
  const el = id => container.querySelector("#" + id);
  const key = el("shortcutKey"), side = el("shortcutSide"), stage = el("stageShortcut");
  const tap = el("tapKey"), hold = el("holdAction"), stageDual = el("stageTapHold");
  for (const entry of catalog.shortcutKeys) {
    key.add(new Option(entry.cap === entry.label ? entry.cap : entry.cap + " · " + entry.label, entry.value));
    tap.add(key.lastElementChild.cloneNode(true));
  }
  let group;
  for (const action of holdActions) {
    if (!group || group.label !== action.group) {
      group = document.createElement("optgroup");
      group.label = action.group;
      hold.append(group);
    }
    group.append(new Option(action.label, action.prefix));
  }
  const candidate = splitShortcut(currentValue);
  const initial = candidate && catalog.shortcutKeys.some(entry => entry.value === candidate.key) ? candidate : null;
  const dual = splitTapHold(currentValue);
  const initialDual = dual && catalog.shortcutKeys.some(entry => entry.value === dual.key) ? dual : null;
  const basic = catalog.shortcutKeys.some(entry => entry.value === currentValue);
  let mask = initial?.mask ?? 0;
  key.value = String(initial?.key ?? (basic ? currentValue : readKey("KeyC")));
  side.value = initial?.right ? "right" : "left";
  tap.value = String(initialDual?.key ?? (basic ? currentValue : readKey("Escape")));
  hold.value = String(initialDual?.prefix ?? holdActions[0].prefix);
  function updateTapHold() {
    const code = tapHoldCode(Number(hold.value), Number(tap.value));
    el("tapHoldOutput").textContent = code === null ? "选择轻点和长按功能" : catalog.describe(code).label;
    stageDual.disabled = code === null || code === currentValue;
    stageDual.textContent = code === currentValue ? "已选中此动作" : "加入改键草稿";
  }
  tap.onchange = hold.onchange = updateTapHold;
  stageDual.onclick = () => {
    const code = tapHoldCode(Number(hold.value), Number(tap.value));
    if (code !== null) onChoose(code, true);
  };
  function updateShortcut() {
    const code = shortcutCode(mask, Number(key.value), side.value === "right");
    for (const button of el("shortcutMods").children)
      button.setAttribute("aria-pressed", !!(mask & Number(button.value)));
    el("shortcutOutput").textContent = code === null ? "选择至少一个修饰键" : catalog.describe(code).label;
    stage.disabled = code === null || code === currentValue;
    stage.textContent = code !== null && code === currentValue ? "已选中此组合" : "加入改键草稿";
  }
  for (const mod of shortcutModifiers) {
    const button = document.createElement("button");
    button.type = "button";
    button.value = String(mod.bit);
    button.textContent = mod.label;
    button.onclick = () => { mask ^= mod.bit; updateShortcut(); };
    el("shortcutMods").append(button);
  }
  key.onchange = side.onchange = updateShortcut;
  stage.onclick = () => {
    const code = shortcutCode(mask, Number(key.value), side.value === "right");
    if (code !== null) onChoose(code, true);
  };
  const kinds = container.querySelectorAll(".map-kind button");
  function showKind(id) {
    for (const button of kinds) {
      const active = button.id === id;
      button.setAttribute("aria-pressed", active);
      el(button.getAttribute("aria-controls")).hidden = !active;
    }
    listen(false);
  }
  for (const button of kinds) button.onclick = () => showKind(button.id);

  function setValue(value) {
    currentValue = value;
    const chord = splitShortcut(value);
    if (chord && catalog.shortcutKeys.some(entry => entry.value === chord.key)) {
      mask = chord.mask;
      key.value = String(chord.key);
      side.value = chord.right ? "right" : "left";
    }
    const dual = splitTapHold(value);
    if (dual && catalog.shortcutKeys.some(entry => entry.value === dual.key)) {
      tap.value = String(dual.key);
      hold.value = String(dual.prefix);
    }
    updateShortcut();
    updateTapHold();
    for (const button of options.children) {
      button.setAttribute("aria-pressed", Number(button.dataset.value) === value);
    }
  }
  function list() {
    const searching = filters.query.trim() !== "";
    for (const button of groups.children)
      button.setAttribute("aria-pressed", !searching && button.textContent === filters.group);
    const entries = catalog.list(filters.group, filters.query);
    const fragment = document.createDocumentFragment();
    for (const entry of entries) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "map-option";
      button.dataset.value = entry.value;
      button.setAttribute("aria-pressed", entry.value === currentValue);
      button.title = entry.id + " · " + hexCode(entry.value);
      const keycap = document.createElement("kbd");
      keycap.textContent = entry.cap;
      const name = document.createElement("span");
      name.textContent = entry.label;
      if (entry.label === entry.id && entry.group === "全部") button.append(name);
      else button.append(keycap, name);
      button.onclick = () => onChoose(entry.value);
      fragment.append(button);
    }
    options.replaceChildren(fragment);
    options.scrollTop = 0;
    if (!entries.length) {
      status.textContent = /^0x/i.test(filters.query.trim())
        ? "十六进制键码在 0x 后填 1 至 4 位数字或 A–F，例如 0x0029。"
        : "没有匹配项。试试「音量」「退格」或完整键码。";
    } else status.textContent = searching ? "找到 " + entries.length + " 个功能" : "";
  }
  for (const group of keyGroups) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = group;
    button.onclick = () => {
      filters.group = group;
      filters.query = search.value = "";
      list();
    };
    groups.append(button);
  }
  search.value = filters.query;
  search.oninput = () => { filters.query = search.value; list(); };

  function listen(on) {
    recording = on;
    heldModifier = null;
    record.setAttribute("aria-pressed", on);
    record.textContent = on ? "取消录入" : "录入单键";
    hint.textContent = on ? "按一下希望发送的键。Esc 取消录入，Tab 返回页面导航。" : "";
  }
  function accept(code) {
    const value = readKey(code);
    if (value === undefined) {
      hint.textContent = "浏览器无法识别这个按键。可以按另一个键，或从功能列表选择。";
      return;
    }
    listen(false);
    onChoose(value);
  }
  record.onclick = () => {
    record.focus();
    listen(!recording);
  };
  record.onblur = () => listen(false);
  // Only the explicitly armed, focused control accepts a keystroke.
  record.onkeydown = (e) => {
    if (!recording) return;
    if (e.key === "Tab") { listen(false); return; }
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape") { listen(false); return; }
    if (e.repeat) return;
    if (e.isComposing) { heldModifier = null; return; }
    if (heldModifier === null && /^(Shift|Control|Alt|Meta)(Left|Right)$/.test(e.code) &&
        [e.shiftKey, e.ctrlKey, e.altKey, e.metaKey].filter(Boolean).length <= 1) {
      heldModifier = e.code;
      return;
    }
    if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) {
      heldModifier = null;
      hint.textContent = "要同时发送几个键，请切到「组合快捷键」选择修饰键和主键。";
      return;
    }
    accept(e.code);
  };
  record.onkeyup = (e) => {
    if (recording && heldModifier === e.code) {
      e.preventDefault();
      heldModifier = null;
      accept(e.code);
    }
  };
  list();
  updateShortcut();
  updateTapHold();
  showKind(initialDual ? "pickTapHold" : initial ? "pickShortcut" : "pickAction");
  return setValue;
}
