import { differences, listenForKey } from "./key-check.js";
import { hexCode } from "./keymap-catalog.js";

function hostKey(code) {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  const names = {
    MetaLeft: "左 ⌘ / Win", MetaRight: "右 ⌘ / Win", ControlLeft: "左 Ctrl", ControlRight: "右 Ctrl",
    AltLeft: "左 Alt / ⌥", AltRight: "右 Alt / ⌥", ShiftLeft: "左 Shift", ShiftRight: "右 Shift",
    ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Space: "空格",
    Comma: ",", Period: ".", Slash: "/", Semicolon: ";", Quote: "'", Escape: "Esc",
  };
  return names[code] ?? code;
}
function button(label, parent, click) {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = label;
  el.onclick = click;
  parent.append(el);
  return el;
}
function cell(parent, tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  return el;
}
function showResult(root, result) {
  const output = root.querySelector("#testObserved");
  const prior = root.querySelector("#testPrior");
  output.textContent = result?.observed || (result?.reason === "timeout" ? "5 秒内未收到" : result?.reason === "blur" ? "测试已中断" : "待测试");
  prior.textContent = result?.startedWith?.length ? result.startedWith.join(" + ") : "无";
  prior.parentElement.hidden = result?.startedWith == null;
  const hints = { blur: "页面失去焦点，可以重新测一次。", timeout: result?.observed ? "已收到按下，等待松开时超时。" : "可换一个正常的键对照。系统快捷键或固件功能可能不会传给页面。" };
  root.querySelector("#testNote").textContent = hints[result?.reason] ?? "";
}

// Selecting a physical position is independent of the keycode sent by the host.
export function mountTester(root, { layout, state, count, actual, reference, referenceError, describe, select, edit, refresh, save, connect, clear }) {
  const key = layout[state.key];
  const at = selector => root.querySelector(selector);
  root.innerHTML = `
    <section class="key-test">
      <div class="test-head"><div><h2>键盘测试</h2><p>轻按实物查看高亮，点上方键帽检查某个位置。</p></div>
        <div class="test-tools"><span id="count"></span><button type="button" id="clearTest">清除测试记录</button></div></div>
      <div class="test-panes"><section class="press-pane" aria-labelledby="pressTitle">
        <h3 id="pressTitle">单键检查</h3>
        <div class="press-source"><kbd id="testSource"></kbd><div><button type="button" class="primary" id="armTest"></button>
          <p>点击后，在 EVO75 上单按并松开这个键。</p></div></div>
        <div class="quick-test" aria-label="快速选择实体键"><span>快速选键</span></div>
        <dl class="press-result" aria-live="polite"><div><dt>浏览器收到</dt><dd id="testObserved"></dd></div>
          <div hidden><dt>点击时按着</dt><dd id="testPrior"></dd></div></dl><p id="testNote" class="test-note"></p>
      </section><section class="firmware-pane" aria-labelledby="firmwareTitle">
        <div class="test-sectionhead"><h3 id="firmwareTitle">实机映射</h3><button type="button" id="readMap">重新读取键位</button></div>
        <div id="deviceLayers"></div></section></div>
      <details id="mapComparison"><summary><strong>全键位对照</strong><span id="compareSummary"></span></summary>
        <div class="compare-body"><div class="test-sectionhead"><p id="referenceInfo"></p><button type="button" id="saveReference"></button></div>
          <div id="mapDifferences"></div></div></details>
    </section>`;
  at("#count").textContent = count + " / " + layout.length;
  at("#clearTest").onclick = clear;
  at("#testSource").textContent = key.name;
  const arm = at("#armTest");
  const armLabel = "测试 " + key.name;
  arm.textContent = armLabel;
  let stop = null;
  showResult(root, state.results.get(state.key));
  arm.onclick = event => {
    if (!event.isTrusted) return;
    if (stop) { stop(); return; }
    arm.textContent = "结束测试";
    at("#testObserved").textContent = "请按 " + key.name + "…";
    at("#testPrior").parentElement.hidden = true;
    at("#testNote").textContent = "";
    const subject = state.key;
    stop = listenForKey(arm, event, hostKey, result => {
      stop = null;
      if (result.reason !== "cancel") state.results.set(subject, result);
      arm.textContent = armLabel;
      showResult(root, state.results.get(subject));
    });
  };
  for (const name of ["A", "S", "D", "F", "X"]) {
    const index = layout.findIndex(k => k.name === name);
    const pick = button(name, at(".quick-test"), () => select(index));
    pick.setAttribute("aria-pressed", String(index === state.key));
  }
  at("#readMap").disabled = !actual;
  at("#readMap").onclick = refresh;
  const layers = at("#deviceLayers");
  if (actual) {
    cell(layers, "p", key.name + " 最近一次读到的四层功能。点一层可进入改键预览。");
    for (let layer = 0; layer < 4; layer++) {
      const value = actual[layer * 96 + key.slot], fn = describe(value);
      const row = button("", layers, () => edit(state.key, layer));
      row.className = "layer-read";
      cell(row, "span", "第 " + layer + " 层");
      cell(row, "strong", fn.label);
      cell(row, "code", hexCode(value));
      row.setAttribute("aria-label", "编辑第 " + layer + " 层 " + key.name + "，当前为" + fn.label);
    }
  } else {
    cell(layers, "p", "连接 USB 后可查看这个位置在四层里的真实功能。单键检查可直接使用。");
    button("连接 EVO75", layers, connect);
  }
  const comparison = at("#mapComparison");
  comparison.open = state.comparisonOpen;
  const changed = reference && actual ? differences(reference.map, actual) : null;
  at("#compareSummary").textContent = changed ? (changed.length ? changed.length + " 处不同" : "384 个位置一致") :
    !actual ? "等待实机" : "尚无对照";
  at("#referenceInfo").textContent = referenceError || (reference ?
    "本浏览器的 EVO75 对照 · " + new Date(reference.savedAt).toLocaleString("zh-CN", { hour12: false }) :
    "键盘工作正常时保存四层键位，下次可对照 384 个位置。");
  const saveButton = at("#saveReference");
  saveButton.textContent = reference ? "更新对照" : "保存实机对照";
  saveButton.disabled = !actual;
  saveButton.onclick = save;
  const diffList = at("#mapDifferences");
  for (const index of changed ?? []) {
    const source = layout.findIndex(k => k.slot === index % 96), layer = Math.floor(index / 96);
    const row = document.createElement("div");
    row.className = "map-difference";
    const position = source < 0 ? "矩阵 " + Math.floor(index % 96 / 16) + "," + index % 16 : layout[source].name;
    cell(row, "strong", "第 " + layer + " 层 · " + position);
    const before = reference.map[index], now = actual[index];
    const delta = cell(row, "span", "对照 " + describe(before).label + " → 实机 " + describe(now).label);
    cell(delta, "small", hexCode(before) + " → " + hexCode(now));
    if (source >= 0) button("预览恢复此键", row, () => edit(source, layer, before));
    diffList.append(row);
  }
  return () => {
    state.comparisonOpen = comparison.open;
    stop?.();
  };
}
