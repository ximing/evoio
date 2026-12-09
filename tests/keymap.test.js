import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCatalog, capturedValue } from "../keymap-catalog.js";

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
