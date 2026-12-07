import { test } from "node:test";
import assert from "node:assert/strict";
import { LivePreview } from "../live-preview.js";
import { sample } from "../effects.js";
test("rapid edits coalesce and both zones restore without EEPROM saves", async () => {
  const original = { 2: [0, 6, 1, 50, 200], 3: [100, 44, 127, 240, 255] },
    state = structuredClone(original),
    writes = [];
  const kb = {
    lights: async (c) => [...state[c]],
    setLights: async (c, next, prev, opts) => {
      assert.equal(opts.save, false);
      assert.deepEqual(prev, state[c]);
      state[c] = [...next];
      writes.push([c, next[1]]);
      return [...next];
    },
  };
  const live = new LivePreview(kb, () => {});
  live.select(3, [100, 30, 100, 120, 200]);
  live.select(3, [100, 38, 100, 120, 200]);
  live.select(2, [45, 1, 2, 100, 230]);
  await live.flush();
  assert.deepEqual(writes, [
    [3, 38],
    [2, 1],
  ]);
  live.select(3, [60, 13, 100, 120, 230]);
  await live.stop();
  assert.deepEqual(state, original);
  assert.deepEqual(writes.slice(2), [
    [3, 44],
    [2, 6],
  ]);
});
test("non-breathing spatial and reactive effects change across successive frames", () => {
  for (const id of [12, 13, 17, 19, 24, 28, 30, 42, 45]) {
    const at = (t) =>
      Array.from({ length: 64 }, (_, i) =>
        sample(id, i % 16, i >> 4, t, [], 200, 0.9),
      );
    assert.notDeepEqual(at(0.4), at(1.1), String(id));
  }
  for (let id = 31; id <= 41; id++) {
    const at = (ms) =>
      sample(
        id,
        6,
        2,
        0,
        [{ x: 6, y: 2, when: performance.now() - ms }],
        180,
        0.8,
      ).level;
    assert.ok(at(0) > at(500), "reactive " + id);
  }
});
