// Display names stay separate from the VIA names used for import, export and USB.
export const keyGroups = ["常用", "键盘输入", "导航编辑", "媒体", "EVO75", "层与宏", "全部"];
const common = [
  "KC_ESC", "KC_BSPC", "KC_DEL", "KC_ENT", "KC_LCTL", "KC_LGUI",
  "KC_MUTE", "KC_VOLD", "KC_VOLU", "KC_MPLY", "KC_CAPS", "LG_MO",
];
const labels = new Map();
function define(group, rows) {
  for (const [id, cap, label, aliases = ""] of rows)
    labels.set(id, { group, cap, label, aliases });
}
define("键盘输入", [
  ["KC_ESC", "Esc", "退出", "Escape 取消 退出键"], ["KC_ENT", "Enter", "回车", "Return 换行"],
  ["KC_TAB", "Tab", "制表", "缩进"], ["KC_SPC", "Space", "空格", "spacebar"],
  ["KC_CAPS", "Caps Lock", "大写锁定", "CapsLock 大小写 切换"],
  ["KC_LCTL", "L Ctrl", "左 Control", "ctrl control 控制"], ["KC_RCTL", "R Ctrl", "右 Control", "ctrl control 控制"],
  ["KC_LSFT", "L Shift", "左 Shift", "上档 换挡"], ["KC_RSFT", "R Shift", "右 Shift", "上档 换挡"],
  ["KC_LALT", "L Alt", "左 Alt / Option", "opt ⌥"], ["KC_RALT", "R Alt", "右 Alt / Option", "opt ⌥"],
  ["KC_LGUI", "L ⌘", "左 Cmd / Win", "command windows meta super 徽标"], ["KC_RGUI", "R ⌘", "右 Cmd / Win", "command windows meta super 徽标"],
  ["KC_MINS", "−", "减号", "- 下划线"], ["KC_EQL", "=", "等号"], ["KC_LBRC", "[", "左方括号"],
  ["KC_RBRC", "]", "右方括号"], ["KC_BSLS", "\\", "反斜杠"], ["KC_SCLN", ";", "分号"],
  ["KC_QUOT", "'", "单引号"], ["KC_GRV", "`", "反引号", "~"], ["KC_COMM", ",", "逗号"],
  ["KC_DOT", ".", "句点", "句号"], ["KC_SLSH", "/", "斜杠"],
]);
for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ")
  define("键盘输入", [["KC_" + letter, letter, "字母 " + letter]]);
for (const digit of "1234567890") {
  define("键盘输入", [["KC_" + digit, digit, "数字 " + digit], ["KC_P" + digit, "Num " + digit, "小键盘 " + digit, "numpad"]]);
}
for (let n = 1; n <= 24; n++)
  define("键盘输入", [["KC_F" + n, "F" + n, "功能键 F" + n]]);
define("导航编辑", [
  ["KC_BSPC", "⌫", "退格", "Backspace 向后删除"], ["KC_DEL", "Del", "向前删除", "Delete"],
  ["KC_INS", "Ins", "插入", "Insert"], ["KC_HOME", "Home", "开头", "行首 首页"],
  ["KC_END", "End", "末尾", "行尾 末页"], ["KC_PGUP", "PgUp", "向上翻页", "PageUp 上一页"],
  ["KC_PGDN", "PgDn", "向下翻页", "PageDown 下一页"], ["KC_LEFT", "←", "向左", "方向键 Left"],
  ["KC_RGHT", "→", "向右", "方向键 Right"], ["KC_UP", "↑", "向上", "方向键 Up"], ["KC_DOWN", "↓", "向下", "方向键 Down"],
  ["KC_PSCR", "PrtSc", "打印屏幕", "print screen 截屏 截图"], ["KC_APP", "Menu", "应用菜单", "菜单键"],
  ["KC_UNDO", "Undo", "撤销"], ["KC_CUT", "Cut", "剪切"], ["KC_COPY", "Copy", "复制"], ["KC_PASTE", "Paste", "粘贴"],
  ["KC_FIND", "Find", "查找"], ["KC_PAUS", "Pause", "暂停键"],
]);
define("媒体", [
  ["KC_MUTE", "Mute", "静音", "声音 音量 mute"], ["KC_VOLD", "Vol −", "减小音量", "音量降低 volume down 小声"],
  ["KC_VOLU", "Vol +", "增大音量", "音量提高 volume up 大声"], ["KC_MPLY", "▶Ⅱ", "播放 / 暂停", "音乐 play pause"],
  ["KC_MPRV", "Prev", "上一曲", "上一首 previous"], ["KC_MNXT", "Next", "下一曲", "下一首 next"],
  ["KC_MSTP", "Stop", "停止播放"], ["KC_MFFD", "≫", "快进"], ["KC_MRWD", "≪", "快退"],
  ["KC_BRIU", "☀ +", "提高屏幕亮度", "brightness"], ["KC_BRID", "☀ −", "降低屏幕亮度", "brightness"],
  ["KC_CALC", "Calc", "计算器"], ["KC_MAIL", "Mail", "邮件"], ["KC_EJCT", "Eject", "推出媒体"],
]);
define("EVO75", [
  ["BL_ON", "BL on", "打开背光"], ["BL_OFF", "BL off", "关闭背光"],
  ["BL_DEC", "BL −", "降低背光亮度"], ["BL_INC", "BL +", "提高背光亮度"],
  ["BL_TOGG", "BL", "切换背光开关"], ["BL_STEP", "BL ›", "切换背光亮度档位"],
  ["BL_BRTG", "BL ∿", "切换背光呼吸"],
  ["RGB_TOG", "RGB", "切换 RGB 开关"], ["RGB_MOD", "RGB ›", "下一个 RGB 灯效"],
  ["RGB_RMOD", "RGB ‹", "上一个 RGB 灯效"], ["RGB_HUI", "Hue +", "增加 RGB 色相"],
  ["RGB_HUD", "Hue −", "减少 RGB 色相"], ["RGB_SAI", "Sat +", "提高 RGB 饱和度"],
  ["RGB_SAD", "Sat −", "降低 RGB 饱和度"], ["RGB_VAI", "RGB +", "提高 RGB 亮度"],
  ["RGB_VAD", "RGB −", "降低 RGB 亮度"], ["RGB_SPI", "Spd +", "加快 RGB 灯效"],
  ["RGB_SPD", "Spd −", "放慢 RGB 灯效"],
  ["2.4G", "2.4G", "切换到 2.4G 模式"], ["USB", "USB", "切换到有线模式"],
  ["BLE1", "BT 1", "蓝牙通道 1"], ["BLE2", "BT 2", "蓝牙通道 2"], ["BLE3", "BT 3", "蓝牙通道 3"],
  ["BAT", "Batt", "查看电量", "电池"], ["WLO", "Win", "Win 键锁定"], ["SIX_N", "NKRO", "切换六键 / 全键无冲"],
  ["TEST", "RGB", "测试键盘颜色"], ["KbPrSlp", "Sleep 1", "一级休眠"], ["KbdSecS", "Sleep 2", "二级休眠"],
  ["IOS_SIRI", "Siri", "唤起 Siri"], ["QK_DEB", "Debounce", "按键消抖"],
  ["RTOG", "RGB", "切换背光开关"], ["LG_TOG", "LED", "装饰灯开关"], ["LG_MO", "LED ›", "下一种装饰灯效"],
  ["LG_RM", "LED ‹", "上一种装饰灯效"], ["LG_HUI", "Hue +", "增加装饰灯色相"], ["LG_HUD", "Hue −", "减少装饰灯色相"],
  ["LG_SAI", "Sat +", "增加装饰灯饱和度"], ["LG_SAD", "Sat −", "减少装饰灯饱和度"],
  ["LG_VAI", "LED +", "调亮装饰灯"], ["LG_VAD", "LED −", "调暗装饰灯"],
  ["LG_SPI", "Spd +", "加快装饰灯效"], ["LG_SPD", "Spd −", "放慢装饰灯效"],
]);
define("层与宏", [
  ["KC_TRNS", "▽", "沿用下层", "透明 穿透 transparent inherit"], ["KC_NO", "×", "禁用此键", "无操作 禁用屏蔽 no action"],
]);
for (let layer = 0; layer < 4; layer++) {
  define("层与宏", [
    ["MO(" + layer + ")", "Fn " + layer, `按住启用第 ${layer} 层`, "fn 临时 松开返回"],
    ["TG(" + layer + ")", "TG " + layer, `开关第 ${layer} 层`, "再次按下切回 toggle"],
    ["TO(" + layer + ")", "TO " + layer, `切换到第 ${layer} 层`, "切层"],
  ]);
}
for (let slot = 0; slot < 16; slot++)
  define("层与宏", [["宏 M" + slot, "M" + slot, "运行宏 M" + slot, "macro" + String(slot).padStart(2, "0")]]);
const normalize = text => text.normalize("NFKC").toLowerCase().trim();
export const hexCode = value => "0x" + value.toString(16).toUpperCase().padStart(4, "0");
// QMK's modified keycode stores one basic key, four modifier bits and a shared right-side flag.
export const shortcutModifiers = [
  { bit: 1, key: "Ctrl", label: "Ctrl" }, { bit: 2, key: "Shift", label: "Shift" },
  { bit: 4, key: "Alt", label: "Alt / ⌥" }, { bit: 8, key: "⌘", label: "⌘ / Win" },
];
const isMainKey = value => Number.isInteger(value) && value >= 4 && value <= 0xa4;
export function shortcutCode(mask, key, right = false) {
  if (!Number.isInteger(mask) || mask < 1 || mask > 15 || !isMainKey(key)) return null;
  return ((mask | (right ? 16 : 0)) << 8) | key;
}
export function splitShortcut(value) {
  if (!Number.isInteger(value) || value < 0x0100 || value > 0x1fff) return null;
  const key = value & 255, mask = (value >> 8) & 15, right = (value & 0x1000) !== 0;
  return shortcutCode(mask, key, right) === value ? { key, mask, right } : null;
}

// In VIA v12 a Mod-Tap or Layer-Tap pairs its hold action in the high byte with a basic tap key.
export const holdActions = [];
for (const [side, flag] of [["左", 0], ["右", 16]]) {
  for (const mask of [1, 2, 4, 8, 3, 5, 9, 6, 10, 12, 7, 11, 13, 14, 15]) {
    const keys = shortcutModifiers.filter(mod => mask & mod.bit).map(mod => mod.key);
    holdActions.push({ prefix: 0x20 | flag | mask, group: side + "侧修饰键", label: side + " " + keys.join(" + ") });
  }
}
for (let layer = 0; layer < 4; layer++)
  holdActions.push({ prefix: 0x40 + layer, group: "临时层", label: "进入第 " + layer + " 层" });
const holdByPrefix = new Map(holdActions.map(action => [action.prefix, action]));
export function tapHoldCode(prefix, key) {
  return holdByPrefix.has(prefix) && isMainKey(key) ? (prefix << 8) | key : null;
}
export function splitTapHold(value) {
  if (!Number.isInteger(value) || value < 0 || value > 0xffff) return null;
  const prefix = value >> 8, key = value & 255;
  return tapHoldCode(prefix, key) === value ? { prefix, key } : null;
}

// A held physical Fn can enter a momentary layer, including the hold side of LT.
export function fnRoutes(map, fnSlot, codes) {
  const routes = [];
  for (let from = 0; from < 4; from++) {
    const value = map[from * 96 + fnSlot];
    const to = value >= codes._QK_LAYER_TAP && value <= codes._QK_LAYER_TAP_MAX
      ? (value >> 8) & 15 : value - codes._QK_MOMENTARY;
    if (to > from && to < 4) routes.push({ from, to });
  }
  return routes;
}

function unknown(value) {
  const id = hexCode(value);
  return { id, value, cap: id, label: "自定义键码", group: "全部" };
}
export function buildCatalog(codeList, customKeycodes) {
  const deviceNames = new Map(customKeycodes.map(k => [k.name, k]));
  const byName = new Map();
  const byValue = new Map();
  for (const [id, value] of codeList) {
    const custom = deviceNames.get(id);
    const cap = id.replace(/^KC_/, "");
    const display = labels.get(id) ?? { cap, label: id, group: custom ? "EVO75" : "全部", aliases: "" };
    const entry = { ...display, id, value };
    const lightAliases = id.startsWith("LG_") ? "装饰灯 灯光 灯效" :
      id === "RTOG" || /^(BL_|RGB_)/.test(id) ? "背光 灯光 灯效" : "";
    entry.searchText = normalize([id, hexCode(value), display.cap, display.label, display.aliases, lightAliases, custom?.shortName, custom?.title].join(" "));
    byName.set(id, entry);
    if (!byValue.has(value)) byValue.set(value, entry);
  }
  const entries = [...byName.values()];
  const shortcutKeys = [...byValue.values()].filter(entry => isMainKey(entry.value));
  function describe(value) {
    if (byValue.has(value)) return byValue.get(value);
    const dual = splitTapHold(value);
    if (dual && byValue.has(dual.key)) {
      const tap = byValue.get(dual.key).cap, hold = holdByPrefix.get(dual.prefix).label;
      return { value, id: hexCode(value), cap: tap + "/" + hold, label: "轻点 " + tap + "，长按" + hold, group: "轻点 / 长按" };
    }
    const chord = splitShortcut(value);
    const main = chord && byValue.get(chord.key);
    if (!main) return unknown(value);
    const parts = shortcutModifiers.filter(mod => chord.mask & mod.bit).map(mod => mod.key);
    parts.push(main.cap);
    return { value, id: hexCode(value), cap: parts.join("+"),
      label: (chord.right ? "右侧修饰键 " : "") + parts.join(" + "), group: "组合快捷键" };
  }
  return {
    describe, shortcutKeys,
    list(group, query) {
      const needle = normalize(query);
      if (!needle) {
        if (group === "常用") return common.map(id => byName.get(id)).filter(Boolean);
        return group === "全部" ? entries : entries.filter(e => e.group === group);
      }
      if (/^0x[\da-f]{1,4}$/.test(needle)) {
        const value = Number(needle);
        return [describe(value)];
      }
      const parts = needle.split(/\s+/);
      const matches = entries.filter(e => parts.every(part => e.searchText.includes(part)));
      const exact = e => [e.id, e.cap, e.label].some(field => normalize(field) === needle);
      return matches.sort((a, b) => Number(exact(b)) - Number(exact(a)));
    },
  };
}

// Most keys come from the board's existing physical-code table. These also work
// when the target is typed on a full-size keyboard attached to the computer.
const extraBrowserCodes = {
  ControlRight: "KC_RCTL", MetaRight: "KC_RGUI", Insert: "KC_INS", ContextMenu: "KC_APP",
  PrintScreen: "KC_PSCR", ScrollLock: "KC_SLCK", Pause: "KC_PAUS", NumLock: "KC_NLCK",
  NumpadEnter: "KC_PENT", NumpadAdd: "KC_PPLS", NumpadSubtract: "KC_PMNS", NumpadMultiply: "KC_PAST",
  NumpadDivide: "KC_PSLS", NumpadDecimal: "KC_PDOT", NumpadEqual: "KC_PEQL", IntlBackslash: "KC_NUBS",
  AudioVolumeMute: "KC_MUTE", AudioVolumeUp: "KC_VOLU", AudioVolumeDown: "KC_VOLD",
  MediaPlayPause: "KC_MPLY", MediaTrackNext: "KC_MNXT", MediaTrackPrevious: "KC_MPRV", MediaStop: "KC_MSTP",
};
export function capturedValue(code, physicalCodes, codeList) {
  if (code === "Fn") return undefined;
  if (physicalCodes.has(code)) return physicalCodes.get(code);
  if (/^Numpad\d$/.test(code)) return codeList.get("KC_P" + code.at(-1));
  if (/^F(1[3-9]|2[0-4])$/.test(code)) return codeList.get("KC_" + code);
  return codeList.get(extraBrowserCodes[code]);
}
