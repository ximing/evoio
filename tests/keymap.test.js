import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCatalog, capturedValue, fnRoutes, holdActions, shortcutCode, splitShortcut, tapHoldCode, splitTapHold } from "../keymap-catalog.js";

const codes = JSON.parse(readFileSync(new URL("../keycodes.json", import.meta.url)));
const { customKeycodes } = JSON.parse(readFileSync(new URL("../ticktype.json", import.meta.url)));
const dict = new Map(Object.entries(codes).filter(([name]) => !name.startsWith("_")));
customKeycodes.forEach((key, n) => dict.set(key.name, codes._QK_KB + n));
dict.set("MO(1)", codes._QK_MOMENTARY + 1);
dict.set("宏 M15", codes._QK_MACRO + 15);
const catalog = buildCatalog(dict, customKeycodes);

test("common choices are concise while search covers other groups, aliases, macros and raw values", () => {
  assert.equal(catalog.list("常用", "").length, 12);
  assert.equal(catalog.list("全部", "").length, dict.size);
  assert.equal(catalog.list("常用", "0x00a8")[0].label, "静音");
  assert.equal(catalog.list("EVO75", "Esc")[0].value, codes.KC_ESC);
  assert.ok(catalog.list("常用", "音量").some(key => key.value === codes.KC_VOLU));
  assert.ok(catalog.list("常用", "灯光").some(key => key.id === "LG_MO"));
  assert.deepEqual(catalog.list("常用", "md_ble2").map(key => key.id), ["BLE2"]);
  assert.equal(catalog.list("媒体", "macro15")[0].value, dict.get("宏 M15"));
  assert.equal(catalog.describe(codes._QK_MOMENTARY + 1).label, "按住启用第 1 层");
  assert.deepEqual(catalog.list("全部", "0xabcD"), [catalog.describe(0xabcd)]);
  assert.equal(catalog.list("全部", "0xfffff").length, 0);
  assert.notEqual(catalog.describe(0).label, catalog.describe(1).label);
});

test("target capture uses the assigned keycode for the given physical code, including right modifiers and numpad", () => {
  const physical = new Map([["KeyJ", codes.KC_J], ["Fn", dict.get("MO(1)")]]);
  assert.equal(capturedValue("KeyJ", physical, dict), codes.KC_J);
  assert.equal(capturedValue("ControlRight", physical, dict), codes.KC_RCTL);
  assert.equal(capturedValue("Numpad7", physical, dict), codes.KC_P7);
  assert.equal(capturedValue("F23", physical, dict), codes.KC_F23);
  assert.equal(capturedValue("Fn", physical, dict), undefined);
  assert.equal(capturedValue("Unidentified", physical, dict), undefined);
});

test("one-key shortcuts round-trip the modifier side and decode the EVO75's existing shortcuts", () => {
  assert.equal(shortcutCode(8, codes.KC_C), 0x0806);
  assert.equal(catalog.describe(0x082c).label, "⌘ + Space");
  assert.equal(catalog.describe(0x0152).label, "Ctrl + ↑");
  assert.equal(catalog.list("常用", "0x0a21")[0].label, "Shift + ⌘ + 4");
  for (const mask of [1, 6, 15]) for (const right of [true, false]) {
    const code = shortcutCode(mask, codes.KC_C, right);
    assert.deepEqual(splitShortcut(code), { mask, right, key: codes.KC_C });
    assert.equal(catalog.describe(code).label.includes("右侧"), right);
  }
  assert.equal(shortcutCode(0, codes.KC_C), null);
  assert.equal(shortcutCode(8, codes.KC_LGUI), null);
  for (const value of [codes.KC_C, 0x1004, 0x0800, 0x4004, 0x7800]) assert.equal(splitShortcut(value), null);
  assert.ok(catalog.shortcutKeys.some(e => e.value === codes.KC_C));
  assert.ok(catalog.shortcutKeys.every(e => e.value >= 4 && e.value <= 0xa4));
});

test("Fn examples follow the physical Fn slot on each layer, including custom routes and Layer-Tap", () => {
  const map = Array(384).fill(codes.KC_TRNS), fn = 92;
  map[fn] = codes._QK_MOMENTARY + 2;
  map[96 + fn] = codes._QK_MOMENTARY + 3;
  assert.deepEqual(fnRoutes(map, fn, codes), [{ from: 0, to: 2 }, { from: 1, to: 3 }]);
  map[fn] = codes._QK_LAYER_TAP | (3 << 8) | codes.KC_SPC;
  map[96 + fn] = codes._QK_TOGGLE_LAYER + 3;
  assert.deepEqual(fnRoutes(map, fn, codes), [{ from: 0, to: 3 }]);
  map[fn] = codes._QK_MOMENTARY + 4;
  assert.deepEqual(fnRoutes(map, fn, codes), []);
});

test("tap/hold encodes the chosen tap and hold, and preserves other 16-bit keycodes", () => {
  assert.equal(tapHoldCode(0x21, codes.KC_ESC), 0x2129);
  assert.equal(tapHoldCode(0x42, codes.KC_SPC), 0x422c);
  assert.deepEqual(splitTapHold(0x3f06), { prefix: 0x3f, key: codes.KC_C });
  assert.equal(catalog.describe(0x2129).label, "轻点 Esc，长按左 Ctrl");
  assert.equal(catalog.list("常用", "0x422c")[0].label, "轻点 Space，长按进入第 2 层");
  for (const action of holdActions) {
    const value = tapHoldCode(action.prefix, codes.KC_A);
    assert.deepEqual(splitTapHold(value), { prefix: action.prefix, key: codes.KC_A });
    assert.equal(splitShortcut(value), null);
  }
  for (const value of [0x0806, 0x2004, 0x3004, 0x4404, 0x21300, -1, 0x2100, 0x78ff])
    assert.equal(splitTapHold(value), null);
  assert.equal(tapHoldCode(0x44, codes.KC_A), null);
  assert.equal(tapHoldCode(0x21, 0x0806), null);
  assert.equal(catalog.describe(0x4404).cap, "0x4404");
});
