import { hexCode, keyGroups } from "./keymap-catalog.js";

export function mountKeyPicker(container, { catalog, filters, currentValue, onChoose, readKey }) {
  container.innerHTML = `
    <div class="map-picker-head"><h3>选择新功能</h3>
      <input type="search" id="codeFind" aria-label="搜索全部功能或键码" placeholder="搜索中文、键名或键码">
      <button type="button" id="recordKey" aria-pressed="false">按键录入</button></div>
    <p id="recordHint" class="map-inline-note" role="status"></p>
    <div class="map-groups" role="group" aria-label="功能分类"></div>
    <div class="map-options" role="group" aria-label="可分配的功能"></div>
    <p id="mapResults" class="map-inline-note" role="status"></p>`;
  const search = container.querySelector("#codeFind");
  const groups = container.querySelector(".map-groups");
  const options = container.querySelector(".map-options");
  const status = container.querySelector("#mapResults");
  const record = container.querySelector("#recordKey");
  const hint = container.querySelector("#recordHint");
  let recording = false;
  let heldModifier = null;

  function setValue(value) {
    currentValue = value;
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
    record.textContent = on ? "取消录入" : "按键录入";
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
      hint.textContent = "一次录入一个键。组合动作可以在「宏」中编辑。";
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
  return setValue;
}
