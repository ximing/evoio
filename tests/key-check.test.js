import test from "node:test";
import assert from "node:assert/strict";
import { chord, modifiers, differences, makeReference, parseReference, reconcileMap } from "../key-check.js";

test("single-key results keep physical host codes and both sides of modifiers distinguishable", () => {
  const name = code => ({ KeyA: "A", MetaRight: "右 ⌘ / Win", ArrowLeft: "←" })[code];
  assert.equal(chord({ code: "KeyA", metaKey: true }, name), "⌘ / Win + A");
  assert.equal(chord({ code: "ArrowLeft", ctrlKey: true, shiftKey: true }, name), "Ctrl + Shift + ←");
  assert.equal(chord({ code: "MetaRight", metaKey: true }, name), "右 ⌘ / Win");
  assert.deepEqual(modifiers({ altKey:true }), ["Alt / ⌥"]);
});

test("the stored reference is a copy and compares every 16-bit position, including holes and layer 3", () => {
  const map = Array(384).fill(1);
  const ref = makeReference(map);
  map[0] = 0;
  map[383] = 0xbeef;
  assert.deepEqual(differences(parseReference(JSON.stringify(ref)).map, map), [0,383]);
  for (const bad of [{ ...ref, model:"other" }, { ...ref, savedAt:"invalid" }, { ...ref, map:[1] }])
    assert.throws(() => parseReference(JSON.stringify(bad)));
  assert.throws(() => makeReference(Array(384)));
});

test("re-reading preserves unrelated draft changes, removes edits already applied, and updates untouched slots", () => {
  const previous = [1,2,3,4,5], actual = [11,12,33,14,15], draft = [1,22,33,44,5];
  const edits = new Map([[1,2],[2,3]]);
  reconcileMap(previous, actual, draft, edits);
  assert.deepEqual(draft, [11,22,33,44,15]);
  assert.deepEqual([...edits], [[1,12]]);
});
