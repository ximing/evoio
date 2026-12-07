import { LivePreview } from "./live-preview.js";
import { importVia, exportVia } from "./via-file.js";
import { Keyboard, filter, validate } from "./device.js";
import { sample, keyNames, stripNames } from "./effects.js";
const [def, extended, codes] = await Promise.all(
  ["ticktype.json", "definition.json", "keycodes.json"].map(async (name) =>
    (await fetch(name)).json(),
  ),
);
const $ = (s) => document.querySelector(s),
  byId = (id) => document.getElementById(id);
const keys = def.layouts.keys,
  rows = [
    "Esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 Del",
    "` 1 2 3 4 5 6 7 8 9 0 - = Backspace Home",
    "Tab Q W E R T Y U I O P [ ] \\ PgUp",
    "Caps A S D F G H J K L ; ' Enter PgDn",
    "Shift Z X C V B N M , . / Shift ↑ 灯效按钮",
    "Ctrl Win Alt Space Alt Fn ← ↓ →",
  ];
const physical = rows.flatMap((r) => r.split(" "));
const browserCodes = [
  "Escape F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 Delete",
  "Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace Home",
  "Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash PageUp",
  "CapsLock KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Enter PageDown",
  "ShiftLeft KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight ArrowUp End",
  "ControlLeft MetaLeft AltLeft Space AltRight Fn ArrowLeft ArrowDown ArrowRight",
]
  .join(" ")
  .split(" ");
const baseCodes = [
  41, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 76, 53, 30, 31, 32, 33,
  34, 35, 36, 37, 38, 39, 45, 46, 42, 74, 43, 20, 26, 8, 21, 23, 28, 24, 12, 18,
  19, 47, 48, 49, 75, 57, 4, 22, 7, 9, 10, 11, 13, 14, 15, 51, 52, 40, 78, 225,
  29, 27, 6, 25, 5, 17, 16, 54, 55, 56, 229, 82, 77, 224, 227, 226, 44, 230,
  0x5221, 80, 81, 79,
];
const buttons = [],
  lamps = [],
  tested = new Set(),
  held = new Set(),
  hits = [];
const addr = (k) => k.row * 16 + k.col;
let draft,
  device = null,
  baseline = null,
  busy = false,
  page = "灯光",
  zone = 3,
  layer = 0,
  selected = 0,
  slot = 0,
  edition = "extended",
  paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
let follow = null,
  group = "全部",
  nextDemo = 0,
  demoKey = 0;
let phase = 0,
  prevFrame = 0,
  search = "",
  codeSearch = "",
  macroMode = "文本",
  macroInput = null;
const notice = (s) => (byId("message").textContent = s);
const demo = () => {
  const map = Array(384).fill(1);
  keys.forEach((k, i) => (map[addr(k)] = baseCodes[i]));
  return {
    format: "evoio/1",
    model: "36b0:30a9",
    light: { 2: [70, 6, 2, 160, 235], 3: [125, 19, 110, 165, 220] },
    map,
    macros: Array(338).fill(0),
  };
};
draft = demo();
const tabs = ["灯光", "按键映射", "宏", "键盘测试", "配置文件"];
function action(label, fn, parent, cls = "") {
  const el = document.createElement("button");
  el.textContent = label;
  el.className = cls;
  el.onclick = fn;
  parent.append(el);
  return el;
}
for (const name of tabs)
  action(
    name,
    () => {
      if (name === page) return;
      if (follow) {
        exclusive(async () => {
          page = name;
          notice("已结束键盘跟随");
        });
        return;
      }
      page = name;
      notice("");
      render();
    },
    $("nav"),
  );
const codeList = new Map(
  Object.entries(codes).filter(([k]) => !k.startsWith("_")),
);
for (let i = 0; i < 4; i++)
  for (const [name, base] of [
    ["MO", codes._QK_MOMENTARY],
    ["TG", codes._QK_TOGGLE_LAYER],
    ["TO", codes._QK_TO],
  ])
    codeList.set(name + "(" + i + ")", base + i);
for (let i = 0; i < 16; i++) codeList.set("宏 M" + i, codes._QK_MACRO + i);
def.customKeycodes.forEach((k, i) => codeList.set(k.name, codes._QK_KB + i));
const reverse = new Map([...codeList].map(([k, v]) => [v, k]));
const nameOf = (v) =>
  reverse.get(v)?.replace(/^KC_/, "") ?? "0x" + v.toString(16).padStart(4, "0");
function strike(i) {
  if (i < 0) return;
  const k = keys[i];
  hits.push({ x: k.x, y: k.y, when: performance.now() });
  if (hits.length > 12) hits.shift();
  nextDemo = performance.now() + 1250;
  paint();
}
// Adjacent switches share a cutout in the case. Keep metal between the F-key groups.
const wells = [];
for (const k of keys) {
  if (k.row === 4 && k.col === 15) continue;
  const last = wells.at(-1);
  if (last && last.y === k.y && last.x + last.w === k.x) last.w += k.w;
  else wells.push({ x: k.x, y: k.y, w: k.w, h: k.h });
}
for (const { x, y, w, h } of wells) {
  const well = document.createElement("i");
  well.className = "switch-well";
  well.setAttribute("aria-hidden", "true");
  well.style.cssText = `left:${x / 16 * 100}%;top:${y / 6.25 * 100}%;width:${w / 16 * 100}%;height:${h / 6.25 * 100}%`;
  byId("board").append(well);
}
keys.forEach((k, i) => {
  const e = action(
    "",
    () => {
      if (page === "灯光" && physical[i] === "灯效按钮") {
        zone = 2;
        search = "";
        group = "全部";
        const modes = names(zone).map(([, id]) => id).filter(id => id > 0 && id < 10);
        const next = (modes.indexOf(draft.light[zone][1]) + 1) % modes.length;
        selectEffect(modes[next]);
        return;
      }
      strike(i);
      selected = i;
      if (page === "按键映射") render();
    },
    byId("board"),
    "key " + k.color,
  );
  e.style.cssText =
    "left:" +
    (k.x / 16) * 100 +
    "%;top:" +
    (k.y / 6.25) * 100 +
    "%;width:" +
    (k.w / 16) * 100 +
    "%;height:" +
    (k.h / 6.25) * 100 +
    "%";
  const face = document.createElement("span");
  face.className = "face";
  e.append(face);
  if (physical[i] === "灯效按钮") {
    e.classList.add("light-switch");
    const ring = document.createElement("i");
    ring.className = "medallion";
    ring.setAttribute("aria-hidden", "true");
    e.append(ring);
  } else {
    const bevel = document.createElement("i");
    bevel.className = "bevel";
    bevel.setAttribute("aria-hidden", "true");
    e.append(bevel);
  }
  if (i === 0) e.classList.add("escape");
  if (physical[i] === "Del") e.classList.add("delete");
  if (k.w > 1 || physical[i].length > 1) e.classList.add("word");
  if (physical[i] === "Space") e.classList.add("spacebar");
  if (k.y === 0) e.classList.add("function-key");
  buttons.push(e);
});
// The two perforated metal inserts occupy the gaps on the function row.
for (const [x, position] of [[1.375, "left"], [14.625, "right"]]) {
  const grille = document.createElement("i");
  grille.className = "grille " + position;
  grille.style.left = (x / 16) * 100 + "%";
  grille.setAttribute("aria-hidden", "true");
  byId("board").append(grille);
  lamps.push(grille);
}
lamps.push($(".medallion"));
const upperLegends = new Map([
  ["`", "~"], ...Array.from("1234567890", (n, i) => [n, "!@#$%^&*()"[i]]),
  ["-", "_"], ["=", "+"], ["[", "{"], ["]", "}"], ["\\", "|"], [";", ":"],
  ["'", '"'], [",", "<"], [".", ">"], ["/", "?"],
]);
const capSymbols = { Tab: "⇥", Shift: "⇧", Enter: "↵", Backspace: "←" };
const capLabels = { Caps: "Caps Lock", Ctrl: "Control", Win: "Super", Del: "Delete", Space: "" };
byId("finish").onchange = (event) => {
  $(".stage").dataset.finish = event.target.value;
};
function names(c) {
  return (edition === "extended" ? extended : def).menus[0].content[
    c === 3 ? 1 : 0
  ].content.find((x) => x.label === "Effect").options;
}
function translated(c, id) {
  return names(c).some((p) => p[1] === id)
    ? c === 2
      ? stripNames[id]
      : edition === "tick" && id === 42
        ? "河流"
        : keyNames[id]
    : "固件效果 #" + id;
}
function lightSampler(c) {
  const [b, id, speed, h, s] = draft.light[c],
    strip = c === 2;
  let fx = !strip && edition === "tick" && id === 42 ? 45 : id;
  if (!names(c).some((p) => p[1] === id)) fx = 1;
  const time = phase * (0.25 + speed / (strip ? 4 : 255) * 2.4);
  const brightness = Math.min(1, b / (strip ? 105 : 128));
  return (x, y) => {
    const { hue, saturation, level } = sample(
      fx, x, y, time, hits, h * 360 / 255, s / 255, strip,
    );
    return `hsl(${hue} ${saturation * 100}% 60% / ${brightness * level})`;
  };
}
byId("night").onclick = () => {
  const on = $(".stage").classList.toggle("night");
  byId("night").setAttribute("aria-pressed", on);
  byId("night").textContent = on ? "日光" : "暗室";
  byId("night").title = on ? "切换至日光预览" : "切换至暗室预览";
};
function paint() {
  const keyColor = lightSampler(3);
  const accentColor = lightSampler(2);
  keys.forEach((k, i) => {
    if (physical[i] !== "灯效按钮")
      buttons[i].style.setProperty("--led", keyColor(k.x, k.y));
  });
  // Both inserts and the button share one firmware channel. Sample along each diffuser.
  for (let i = 0; i < 2; i++) {
    const origin = i * 5;
    const colors = [0, 1, 2, 3].map(offset => accentColor(origin + offset, 0));
    lamps[i].style.setProperty("--diffuser", `linear-gradient(180deg, ${colors.join(",")})`);
  }
  const ring = Array.from({ length: 25 }, (_, n) => accentColor(9 + n * 6 / 25, 0));
  ring.push(ring[0]);
  lamps[2].style.setProperty("--diffuser", `conic-gradient(${ring.join(",")})`);
}
function animate(now) {
  if (now - prevFrame > 65) {
    if (!paused && !document.hidden) {
      const mode = draft.light[3][1];
      if (page === "灯光" && mode >= 31 && mode <= 41 && now >= nextDemo) {
        strike([35, 51, 60, 22][demoKey++ % 4]);
      }
      phase += Math.min(0.14, (now - prevFrame) / 1000);
      paint();
    }
    prevFrame = now;
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
function playbackControl() {
  const b = byId("pause");
  b.textContent = paused ? "播放" : "暂停";
  b.title = paused ? "播放预览动画" : "暂停预览动画";
  b.setAttribute("aria-pressed", paused);
}
byId("pause").onclick = () => {
  paused = !paused;
  playbackControl();
};
window.addEventListener("keydown", (e) => {
  if (
    !["灯光", "键盘测试"].includes(page) ||
    e.target.closest("textarea,input,select") ||
    (page !== "键盘测试" &&
      e.target.closest("button") &&
      ["Enter", "Space"].includes(e.code)) ||
    e.repeat
  )
    return;
  const i = browserCodes.indexOf(e.code);
  if (i < 0) return;
  strike(i);
  if (page === "键盘测试") {
    e.preventDefault();
    tested.add(i);
    held.add(i);
    board();
    byId("count").textContent = tested.size + " / " + keys.length;
  }
});
window.addEventListener("keyup", (e) => {
  held.delete(browserCodes.indexOf(e.code));
  board();
});
window.addEventListener("blur", () => {
  held.clear();
  board();
});
function board() {
  buttons.forEach((b, i) => {
    const text =
      page === "按键映射"
        ? nameOf(draft.map[layer * 96 + addr(keys[i])])
        : physical[i];
    const mapping = page === "按键映射";
    const face = b.firstElementChild;
    face.textContent = mapping ? text : (capLabels[text] ?? text);
    face.dataset.symbol = mapping ? "" : (capSymbols[text] ?? "");
    face.dataset.shift = mapping ? "" : (upperLegends.get(text) ?? "");
    b.classList.toggle("reassigned", mapping && text.length > 5);
    b.title = physical[i] === "灯效按钮" && page === "灯光"
      ? "灯效按钮 · 切换装饰灯效果"
      : mapping ? physical[i] + " · " + text : physical[i];
    b.setAttribute("aria-label", b.title);
    b.classList.toggle("sel", page === "按键映射" && i === selected);
    b.classList.toggle("held", page === "键盘测试" && held.has(i));
    b.classList.toggle("tested", page === "键盘测试" && tested.has(i));
  });
  paint();
}
async function exclusive(fn) {
  if (busy) return;
  busy = true;
  $("#panel").inert = true;
  $("nav").inert = true;
  $("#board").inert = true;
  $("#connect").disabled = true;
  try {
    await stopFollow();
    await fn();
  } catch (e) {
    notice(e.name === "NotFoundError" ? "未选择键盘" : e.message);
    if (device?.closed) await detach();
  } finally {
    busy = false;
    $("#panel").inert = false;
    $("nav").inert = false;
    $("#board").inert = false;
    $("#connect").disabled = false;
    render();
  }
}
function followStatus(text, error = false) {
  const el = byId("followStatus");
  if (el) el.textContent = text;
  if (error) notice(text);
}
async function stopFollow() {
  const session = follow;
  if (!session) return;
  await session.stop();
  follow = null;
}
function startFollow() {
  if (!device) return;
  follow = new LivePreview(device, followStatus);
}
function syncLight() {
  if (follow?.active) {
    followStatus("同步中…");
    follow.select(zone, draft.light[zone]);
  }
}
window.addEventListener("beforeunload", (e) => {
  if (follow?.original.size) {
    e.preventDefault();
    e.returnValue = "";
  }
});
async function detach() {
  follow = null;
  const old = device;
  device = null;
  baseline = null;
  if (old) await old.close().catch(() => {});
}
$("#connect").onclick = () =>
  exclusive(async () => {
    if (device) {
      await detach();
      notice("已断开，当前配置保留在页面中");
      return;
    }
    if (!navigator.hid)
      throw Error("请使用 Chrome 或 Edge，通过 localhost 或 HTTPS 打开");
    const [d] = await navigator.hid.requestDevice({ filters: [filter] });
    if (!d) return;
    const k = new Keyboard(d);
    try {
      await k.open();
      const p = await k.read();
      baseline = p;
      draft = structuredClone(p);
      device = k;
      startFollow();
      macroInput = null;
      notice("已从键盘读取配置");
    } catch (e) {
      await k.close();
      throw e;
    }
  });
navigator.hid?.addEventListener("disconnect", async (e) => {
  if (e.device === device?.device) {
    await detach();
    notice("USB 已断开，草稿已保留");
    render();
  }
});
const panel = byId("panel");
const snapshot = () => JSON.stringify(draft) !== JSON.stringify(baseline);
function render() {
  document.body.classList.toggle("online", !!device);
  $("#connect").textContent = device ? "断开连接" : "连接 EVO75";
  $("#connect").title = "连接后选择灯效会临时同步至实体键盘";
  $("#state").textContent = device
    ? snapshot()
      ? "已连接 · 有待写入的更改"
      : "已连接 · 已同步"
    : "离线预览";
  for (const b of $("nav").children) {
    const active = b.textContent === page;
    b.classList.toggle("active", active);
    if (active) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
  playbackControl();
  const isLight = page === "灯光";
  document.body.dataset.page = isLight ? "lights" : page === "按键映射" ? "mapping" : "tools";
  byId("monitorZone").textContent = isLight ? (zone === 3 ? "按键背光" : "装饰灯") : "";
  byId("monitorTitle").textContent = isLight ? translated(zone, draft.light[zone][1]) : "";
  const reactive = zone === 3 && draft.light[3][1] >= 31 && draft.light[3][1] <= 41;
  byId("legend").textContent = isLight
    ? reactive ? "点击键帽可触发 · 实物请敲键" : zone === 2 ? "点按键盘上的圆环可切换装饰灯" : ""
    : page === "按键映射" ? `第 ${layer} 层 · 点选键帽改键`
    : page === "键盘测试" ? "按下实体按键查看高亮" : "";
  board();
  panel.innerHTML = "";
  ({
    灯光: lighting,
    按键映射: mapping,
    键盘测试: tester,
    宏: macros,
    配置文件: profiles,
  })[page]();
}
function lighting() {
  panel.innerHTML = `
    <div class="lighting-layout">
      <section class="zone-panel">
        <h2>灯区</h2><div id="zones"></div>
        <div class="liveBar"><div id="followTools"></div><small id="followStatus" role="status"></small></div>
      </section>
      <section class="effect-panel">
        <div class="sectionhead"><h2>灯效库 <small id="modeCount"></small></h2>
          <input type="search" id="find" placeholder="搜索灯效" aria-label="搜索灯效名称或编号"></div>
        <div class="families" id="families"></div><div class="library" aria-label="灯效列表"></div>
      </section>
      <aside class="controls light-controls">
        <div class="sectionhead"><h2>参数</h2><span id="effectTitle"></span></div>
        <div id="sliders"></div>
        <details class="catalog"><summary>固件名称表</summary>
          <select id="edition" aria-label="固件灯效名称表"><option value="extended">EVO75 扩展 VIA</option><option value="tick">Ticktype</option></select>
        </details>
        <div class="footerActions" id="lightActions"></div>
      </aside>
    </div>`;
  for (const [id, label] of [[3, "按键背光"], [2, "装饰灯"]]) {
    const b = action(label, () => {
      zone = id;
      search = "";
      group = "全部";
      render();
      byId("zones").querySelector(".chosen").focus({ preventScroll: true });
    }, byId("zones"), zone === id ? "chosen" : "");
    b.dataset.zone = id;
    b.setAttribute("aria-pressed", zone === id);
  }
  $("#find").value = search;
  $("#find").oninput = (e) => {
    search = e.target.value;
    gallery();
  };
  $("#edition").value = edition;
  $("#edition").onchange = (e) => {
    edition = e.target.value;
    render();
  };
  const state = draft.light[zone];
  const live = action(
    "实物跟随",
    () => {
      if (follow) {
        exclusive(async () => notice("已恢复跟随前的灯光"));
        return;
      }
      startFollow();
      render();
      syncLight();
    },
    $("#followTools"),
    follow ? "chosen" : "",
  );
  live.disabled = !device;
  live.setAttribute("aria-pressed", !!follow);
  byId("followStatus").textContent = follow
    ? "选择灯效即同步"
    : device
      ? "仅预览网页"
      : "连接键盘后可用";
  for (const name of zone === 3
    ? ["全部", "静态", "流动", "敲击", "氛围"]
    : ["全部", "静态", "流动", "氛围"]) {
    const b = action(name, () => {
      group = name;
      render();
      byId("families").querySelector(".chosen").focus({ preventScroll: true });
    }, byId("families"), name === group ? "chosen" : "");
    b.setAttribute("aria-pressed", name === group);
  }
  $("#effectTitle").textContent =
    translated(zone, state[1]) + " · " + String(state[1]).padStart(2, "0");
  const colors = document.createElement("div");
  colors.className = "colors";
  $("#sliders").after(colors);
  for (const [n, h] of [
    ["珊瑚", 6],
    ["琥珀", 29],
    ["薄荷", 101],
    ["冰蓝", 138],
    ["靛蓝", 171],
    ["紫罗兰", 198],
    ["玫红", 232],
  ]) {
    const b = action(
      "",
      () => {
        state[3] = h;
        state[4] = 232;
        render();
        syncLight();
      },
      colors,
    );
    b.setAttribute("aria-label", n);
    b.title = n;
    b.style.background = "hsl(" + (h * 360) / 255 + " 78% 60%)";
  }
  for (const [idx, label, max] of [
    [0, "亮度", zone === 2 ? 105 : Math.max(128, state[0])],
    [2, "速度", zone === 2 ? 4 : 255],
    [3, "色相", 255],
    [4, "饱和度", 255],
  ]) {
    const wrap = document.createElement("label");
    wrap.textContent = label;
    const out = document.createElement("output");
    out.value = state[idx];
    const input = document.createElement("input");
    input.type = "range";
    input.min = 0;
    input.max = Math.max(max, state[idx]);
    input.value = state[idx];
    input.oninput = () => {
      state[idx] = +input.value;
      out.value = input.value;
      paint();
      syncLight();
      if (device) $("#state").textContent = "已连接 · 有待写入的更改";
    };
    wrap.append(out, input);
    $("#sliders").append(wrap);
  }
  const resumeFollow = !!follow;
  const apply = action(
    "保存到键盘",
    () =>
      exclusive(async () => {
        await applyZone(zone);
        if (resumeFollow) startFollow();
        notice("灯区已保存并回读");
      }),
    $("#lightActions"),
    "primary",
  );
  apply.disabled = !device;
  action(
    "存为预设",
    () => {
      const name = prompt("预设名称");
      if (!name?.trim()) return;
      try {
        const p = readPresets();
        p.push({
          name: name.trim(),
          light: structuredClone(draft.light),
          edition,
        });
        localStorage.setItem("evoio.presets", JSON.stringify(p));
        notice("预设已保存，可在配置文件中加载");
      } catch (e) {
        notice(e.message);
      }
    },
    $("#lightActions"),
  );
  gallery();
}
function selectEffect(id) {
  const values = draft.light[zone];
  values[1] = id;
  phase = 0.7;
  const dark = id === 0 || (zone === 2 && id === 10);
  if (!dark && values[0] === 0) {
    values[0] = zone === 3 ? 80 : 45;
    notice("原亮度为 0，预览亮度已调至 " + values[0]);
  }
  if (zone === 3 && id >= 31 && id <= 41) {
    hits.length = 0;
    strike(35);
  }
  render();
  syncLight();
}
function gallery() {
  const el = $(".library");
  el.replaceChildren();
  for (const [raw, id] of names(zone)) {
    const family =
      zone === 3
        ? id <= 4
          ? "静态"
          : id >= 31 && id <= 41
            ? "敲击"
            : [5, 23, 24, 25, 26, 42, 43, 44].includes(id) && !(edition === "tick" && id === 42)
              ? "氛围"
              : "流动"
        : [0, 4, 9, 10].includes(id)
          ? "静态"
          : [7, 8].includes(id)
            ? "氛围"
            : "流动";
    if (group !== "全部" && family !== group) continue;
    const name = translated(zone, id);
    if (
      !(name + " " + raw + " " + id)
        .toLowerCase()
        .includes(search.trim().toLowerCase())
    )
      continue;
    const e = action(
      "",
      () => {
        const oldScroll = el.scrollTop;
        selectEffect(id);
        $(".library").scrollTop = oldScroll;
        $(".library .chosen")?.focus({ preventScroll: true });
      },
      el,
      "effect" + (id === draft.light[zone][1] ? " chosen" : ""),
    );
    e.title = raw;
    e.setAttribute("aria-pressed", id === draft.light[zone][1]);
    const thumb = document.createElement("canvas");
    thumb.width = 144;
    thumb.height = 46;
    thumb.setAttribute("aria-hidden", "true");
    const ctx = thumb.getContext("2d");
    const mode = zone === 3 && edition === "tick" && id === 42 ? 45 : id;
    const hit = [{ x: 6, y: 2, when: performance.now() - 320 }];
    const strip = zone === 2;
    const base = 174;
    // Use the same spatial sampler as the full keyboard. Each cell is a key gap.
    if (ctx) {
      ctx.fillStyle = "#252b2b";
      ctx.fillRect(0, 0, thumb.width, thumb.height);
      for (let y = 0; y < (strip ? 1 : 5); y++) {
        for (let x = 0; x < (strip ? 3 : 15); x++) {
          const v = sample(mode, strip ? x * 5 : x, y, 1.2, hit, base, 0.78, strip);
          ctx.fillStyle = `hsl(${v.hue} ${35 + 65 * v.saturation}% ${9 + 66 * v.level}%)`;
          if (strip) {
            if (x === 2) {
              ctx.strokeStyle = ctx.fillStyle;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(108, 23, 9, 0, 2 * Math.PI);
              ctx.stroke();
            } else {
              for (let j = 0; j < 5; j++)
                for (let k = 0; k < 3; k++)
                  ctx.fillRect(30 + x * 37 + k * 3, 14 + j * 4, 2, 2);
            }
          } else ctx.fillRect(6 + x * 8.7 + (y % 2) * 1.9, 6 + y * 7.2, 6.6, 4.5);
        }
      }
    }
    const label = document.createElement("span");
    label.textContent = name;
    const number = document.createElement("small");
    number.textContent = String(id).padStart(2, "0");
    label.append(number);
    e.append(thumb, label);
  }
  byId("modeCount").textContent = el.childElementCount;
  if (!el.childElementCount) el.textContent = "没有匹配的灯效";
}
async function applyZone(c) {
  const target = draft.light[c],
    prev = baseline.light[c];
  if (target[1] !== prev[1] && !names(c).some((p) => p[1] === target[1]))
    throw Error("当前名称表中没有这个效果编号，请选择匹配的名称表");
  if (target.every((v, i) => v === prev[i])) return;
  const actual = await device.setLights(c, target, prev);
  baseline.light[c] = actual;
  if (actual.some((v, i) => v !== target[i]))
    throw Error("固件返回了不同的灯光参数，请重新读取配置");
}
function mapping() {
  panel.innerHTML =
    '<div class="layout"><div><div class="sectionhead"><h2>按键映射</h2><div id="layers" class="seg"></div></div><input type="search" id="codeFind" placeholder="搜索键码，如 VOL、RGB、宏、MO" aria-label="搜索键码"><div class="palette tools"></div></div><aside class="controls"><h3 id="keyTitle"></h3><label>16 位键码 <input id="raw" size="8"></label><div id="keyActions" class="tools"></div></aside></div>';
  for (let i = 0; i < 4; i++)
    action(
      "层 " + i,
      () => {
        layer = i;
        render();
      },
      $("#layers"),
      i === layer ? "chosen" : "",
    );
  const ix = layer * 96 + addr(keys[selected]);
  $("#keyTitle").textContent =
    physical[selected] + " → " + nameOf(draft.map[ix]);
  $("#raw").value = "0x" + draft.map[ix].toString(16).padStart(4, "0");
  const stage = () => {
    if (!/^0x[\da-f]{1,4}$/i.test($("#raw").value))
      throw Error("请输入 0x0000 至 0xFFFF");
    draft.map[ix] = Number($("#raw").value);
  };
  action(
    "预览键位",
    () => {
      try {
        stage();
        render();
      } catch (e) {
        notice(e.message);
      }
    },
    $("#keyActions"),
  );
  action(
    "写入此键",
    () =>
      exclusive(async () => {
        stage();
        await device.writeMap(ix, draft.map[ix]);
        baseline.map[ix] = draft.map[ix];
        notice("已写入并回读此键");
      }),
    $("#keyActions"),
    "primary",
  ).disabled = !device;
  const list = () => {
    const p = $(".palette");
    p.replaceChildren();
    for (const [name, value] of codeList)
      if (name.toLowerCase().includes(codeSearch.toLowerCase()))
        action(
          name,
          () => {
            draft.map[ix] = value;
            render();
          },
          p,
          value === draft.map[ix] ? "chosen" : "",
        );
  };
  $("#codeFind").value = codeSearch;
  $("#codeFind").oninput = (e) => {
    codeSearch = e.target.value;
    list();
  };
  list();
}
import { splitSlots, replaceSlot, parseMacro } from "./macro.js";
function macros() {
  if (
    draft.macros.at(-1) !== 0 ||
    draft.macros.filter((v) => v === 0).length < 16
  ) {
    panel.textContent =
      "上次宏写入中断。请在配置文件中导入备份，再写入全部更改。";
    return;
  }
  panel.innerHTML =
    '<div class="wide"><div class="sectionhead"><h2>宏编辑器</h2><select id="slot" aria-label="宏槽位"></select></div><div class="tools" id="macroModes"></div><label id="macroLabel" for="content"></label><textarea id="content" class="slot" spellcheck="false"></textarea><div class="tools" id="builder"></div><div class="tools" id="macroActions"></div><p class="hint">在按键映射中搜索「宏」，将对应槽位分配到按键。</p></div>';
  for (let i = 0; i < 16; i++) $("#slot").add(new Option("M" + i, i));
  $("#slot").value = slot;
  $("#slot").onchange = (e) => {
    slot = +e.target.value;
    macroInput = null;
    render();
  };
  const bytes = splitSlots(draft.macros)[slot],
    plain = bytes.every((v) => v === 9 || v === 10 || (v >= 32 && v < 127));
  if (macroInput === null && !plain) macroMode = "动作";
  const raw = macroMode === "动作",
    hex = (b) => b.toString(16).padStart(2, "0");
  for (const name of ["文本", "动作"])
    action(
      name,
      () => {
        try {
          const data = parseMacro($("#content").value, raw);
          if (
            name === "文本" &&
            data.some((v) => v !== 9 && v !== 10 && (v < 32 || v > 126))
          )
            throw Error("这个宏包含按键动作，请在动作视图中编辑");
          macroMode = name;
          macroInput =
            name === "动作"
              ? data.map(hex).join(" ")
              : String.fromCharCode(...data);
          render();
        } catch (e) {
          notice(e.message);
        }
      },
      $("#macroModes"),
      macroMode === name ? "chosen" : "",
    );
  $("#macroLabel").textContent = raw ? "动作序列（十六进制）" : "发送文本";
  const editor = $("#content");
  editor.value =
    macroInput ??
    (raw ? bytes.map(hex).join(" ") : String.fromCharCode(...bytes));
  editor.oninput = () => (macroInput = editor.value);
  if (raw) {
    const kind = document.createElement("select");
    kind.setAttribute("aria-label", "按键动作");
    ["轻点", "按下", "松开"].forEach((s, i) => kind.add(new Option(s, i + 1)));
    const key = document.createElement("select");
    key.setAttribute("aria-label", "宏按键");
    for (const [n, v] of codeList)
      if (n.startsWith("KC_") && v >= 4 && v <= 255) key.add(new Option(n, v));
    $("#builder").append(kind, key);
    action(
      "追加动作",
      () => {
        editor.value = [
          editor.value.trim(),
          "01",
          hex(+kind.value),
          hex(+key.value),
        ]
          .filter(Boolean)
          .join(" ");
        macroInput = editor.value;
      },
      $("#builder"),
    );
  }
  const stage = () => {
    draft.macros = replaceSlot(
      draft.macros,
      slot,
      parseMacro(editor.value, raw),
    );
    macroInput = null;
  };
  action(
    "保存到草稿",
    () => {
      try {
        stage();
        render();
        notice("宏已加入草稿");
      } catch (e) {
        notice(e.message);
      }
    },
    $("#macroActions"),
  );
  action(
    "写入宏",
    () =>
      exclusive(async () => {
        stage();
        download(baseline);
        await device.writeMacros(draft.macros);
        baseline.macros = [...draft.macros];
        notice("宏已写入并回读");
      }),
    $("#macroActions"),
    "primary",
  ).disabled = !device;
}
function tester() {
  panel.innerHTML =
    '<div class="wide"><div class="sectionhead"><h2>键盘测试</h2><span id="count"></span></div><p class="hint">按下实体按键，键盘图上会留下标记。浏览器收到的键位受系统快捷键、当前映射和输入法影响。</p><div class="tools" id="testActions"></div></div>';
  $("#count").textContent = tested.size + " / " + keys.length;
  action(
    "清除测试记录",
    () => {
      tested.clear();
      held.clear();
      render();
      document.activeElement.blur();
    },
    $("#testActions"),
  );
}
function readPresets() {
  return JSON.parse(localStorage.getItem("evoio.presets") || "[]");
}
function download(p) {
  const a = document.createElement("a"),
    url = URL.createObjectURL(
      new Blob([JSON.stringify(p, null, 2)], { type: "application/json" }),
    );
  a.href = url;
  a.download =
    "EVO75-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function profiles() {
  panel.innerHTML =
    '<div class="layout"><div><h2>配置文件</h2><p class="hint">EVO IO 配置包含两个灯区、四层键位和全部宏。VIA 布局可迁移键位与宏。导入后可以先检查草稿。</p><div class="tools" id="fileActions"></div><input id="file" type="file" accept=".json" hidden><div id="deviceActions" class="tools"></div></div><aside class="controls"><h3>本机灯光预设</h3><div id="presets" class="tools"></div></aside></div>';
  action("导出草稿 JSON", () => download(draft), $("#fileActions"));
  action(
    "导出 VIA 布局",
    () => {
      try {
        download(exportVia(draft, codeList));
      } catch (e) {
        notice(e.message);
      }
    },
    $("#fileActions"),
  );
  action("导入 JSON", () => $("#file").click(), $("#fileActions"));
  $("#file").onchange = async (e) => {
    try {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 200000) throw Error("配置文件过大");
      const data = JSON.parse(await file.text());
      draft = validate(
        data.vendorProductId ? importVia(data, draft, codeList) : data,
      );
      macroInput = null;
      notice("已载入草稿");
      render();
    } catch (e) {
      notice(e.message);
    }
  };
  action(
    "从键盘重新读取",
    () =>
      exclusive(async () => {
        if (snapshot() && !confirm("重新读取将覆盖页面草稿。继续？")) return;
        baseline = await device.read();
        draft = structuredClone(baseline);
        macroInput = null;
        notice("已同步键盘配置");
      }),
    $("#deviceActions"),
  ).disabled = !device;
  action(
    "写入全部更改",
    () =>
      exclusive(async () => {
        const changes = draft.map.reduce(
            (n, v, i) => n + (v !== baseline.map[i]),
            0,
          ),
          lights = [2, 3].filter(
            (c) => String(draft.light[c]) !== String(baseline.light[c]),
          ),
          macroChanged = String(draft.macros) !== String(baseline.macros);
        if (!changes && !lights.length && !macroChanged) {
          notice("没有待写入的更改");
          return;
        }
        if (
          !confirm(
            "写入 " +
              changes +
              " 个键位、" +
              lights.length +
              " 个灯区" +
              (macroChanged ? "和宏缓冲区" : "") +
              "？将先下载原配置备份。",
          )
        )
          return;
        download(baseline);
        for (const c of lights) await applyZone(c);
        for (const [i, v] of draft.map.entries())
          if (v !== baseline.map[i]) {
            await device.writeMap(i, v);
            baseline.map[i] = v;
          }
        if (macroChanged) {
          await device.writeMacros(draft.macros);
          baseline.macros = [...draft.macros];
        }
        notice("全部更改已写入并回读");
      }),
    $("#deviceActions"),
    "primary",
  ).disabled = !device;
  let presets = [];
  try {
    presets = readPresets();
  } catch {
    notice("浏览器中的预设数据不可读");
  }
  if (!presets.length) $("#presets").textContent = "尚未保存灯光预设";
  for (const p of presets)
    action(
      p.name,
      () => {
        try {
          validate({ ...draft, light: p.light });
          draft.light = structuredClone(p.light);
          edition = p.edition === "tick" ? "tick" : "extended";
          page = "灯光";
          render();
          notice("已加载灯光预设");
        } catch (e) {
          notice(e.message);
        }
      },
      $("#presets"),
    );
}
render();
