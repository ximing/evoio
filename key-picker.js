import { hexCode, keyGroups, shortcutCode, shortcutModifiers, splitShortcut } from "./keymap-catalog.js";

export function mountKeyPicker(container, { catalog, filters, currentValue, onChoose, readKey, exampleValue }) {
  container.innerHTML = `
    <div class="map-kind" role="group" aria-label="输出类型">
      <button type="button" id="pickAction" aria-controls="actionPicker">按键或功能</button>
      <button type="button" id="pickShortcut" aria-controls="shortcutPicker">组合快捷键</button>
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
  for (const entry of catalog.shortcutKeys)
    key.add(new Option(entry.cap === entry.label ? entry.cap : entry.cap + " · " + entry.label, entry.value));
  const candidate = splitShortcut(exampleValue ?? currentValue);
  const initial = candidate && catalog.shortcutKeys.some(entry => entry.value === candidate.key) ? candidate : null;
  let mask = initial?.mask ?? 0;
  key.value = String(initial?.key ?? (catalog.shortcutKeys.some(e => e.value === currentValue) ? currentValue : readKey("KeyC")));
  side.value = initial?.right ? "right" : "left";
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
  function showShortcut(on) {
    el("pickAction").setAttribute("aria-pressed", !on);
    el("pickShortcut").setAttribute("aria-pressed", on);
    el("actionPicker").hidden = on;
    el("shortcutPicker").hidden = !on;
    listen(false);
  }
  el("pickAction").onclick = () => showShortcut(false);
  el("pickShortcut").onclick = () => showShortcut(true);

  function setValue(value) {
    currentValue = value;
    const chord = splitShortcut(value);
    if (chord && catalog.shortcutKeys.some(entry => entry.value === chord.key)) {
      mask = chord.mask;
      key.value = String(chord.key);
      side.value = chord.right ? "right" : "left";
    }
    updateShortcut();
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
  showShortcut(!!initial);
  return setValue;
}
