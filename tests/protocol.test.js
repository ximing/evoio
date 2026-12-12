import test from "node:test";
import assert from "node:assert/strict";
import { Keyboard, validate } from "../device.js";
import { splitSlots, replaceSlot, parseMacro } from "../macro.js";
class FakeDevice extends EventTarget {
  map = new Uint8Array(768);
  macros = new Uint8Array(338);
  lights = { 2: [0, 6, 2, 255, 180], 3: [159, 44, 127, 240, 255] };
  async open() {
    this.opened = true;
  }
  async close() {
    this.opened = false;
  }
  async sendReport(id, packet) {
    const [op, a, b, c] = packet,
      r = packet.slice(),
      offset = a * 256 + b;
    switch (op) {
      case 1:
        r[2] = 12;
        break;
      case 17:
        r[1] = 4;
        break;
      case 12:
        r[1] = 16;
        break;
      case 13:
        r[1] = 1;
        r[2] = 82;
        break;
      case 18:
      case 14:
        r.set(
          (op === 18 ? this.map : this.macros).slice(offset, offset + c),
          4,
        );
        break;
      case 8:
        r[3] = this.lights[a][b - 1];
        if (b === 4) r[4] = this.lights[a][4];
        break;
      case 7:
        this.lights[a][b - 1] = c;
        if (b === 4) this.lights[a][4] = r[4];
        break;
      case 5:
        this.map.set(packet.slice(4, 6), (a * 96 + b * 16 + c) * 2);
        break;
      case 4:
        r.set(
          this.map.slice(
            (a * 96 + b * 16 + c) * 2,
            (a * 96 + b * 16 + c) * 2 + 2,
          ),
          4,
        );
        break;
      case 15:
        this.macros.set(packet.slice(4, 4 + c), offset);
        break;
      case 9:
        break;
      default:
        throw Error("bad op");
    }
    queueMicrotask(() =>
      this.dispatchEvent(
        Object.assign(new Event("inputreport"), {
          reportId: id,
          data: new DataView(r.buffer),
        }),
      ),
    );
  }
}
test("read snapshot, write both-byte keycode, independent zones and macro chunks", async () => {
  const d = new FakeDevice(),
    k = new Keyboard(d);
  await k.open();
  const p = await k.read();
  assert.equal(p.light[3][1], 44);
  await k.writeMap(383, 0x5223);
  const target = [23, 3, 2, 44, 120];
  assert.deepEqual(await k.setLights(2, target, p.light[2]), target);
  const bytes = replaceSlot(p.macros, 15, Array(85).fill(65));
  await k.writeMacros(bytes);
  const saved = await k.read();
  assert.equal(saved.map[383], 0x5223);
  assert.deepEqual(saved.macros, bytes);
  assert.deepEqual(saved.light[3], p.light[3]);
  await k.close();
});
test("macro edit preserves other actions and rejects overflow and delimiters", () => {
  const b = replaceSlot(Array(338).fill(0), 3, [1, 2, 224, 1, 1, 4, 1, 3, 224]);
  assert.deepEqual(splitSlots(replaceSlot(b, 1, [65]))[3], splitSlots(b)[3]);
  assert.throws(() => replaceSlot(b, 2, Array(338).fill(65)));
  assert.throws(() => parseMacro("01 00", true));
  assert.throws(() => validate({ format: "evoio/1" }));
});
import { importVia, exportVia } from "../via-file.js";
test("VIA macro text, chords, hold, delay and escape round-trip", async () => {
  const k = new Keyboard(new FakeDevice());
  await k.open();
  const p = await k.read();
  const dict = new Map([
    ["KC_NO", 0],
    ["KC_A", 4],
    ["KC_LCTL", 224],
    ["宏 M0", 0x7700],
  ]);
  const file = exportVia(p, dict);
  file.macros[0] = "Hi{KC_LCTL,KC_A}{250}\\{";
  file.layers[0][0] = "MACRO00";
  const modified = importVia(file, p, dict);
  assert.equal(modified.map[0], 0x7700);
  assert.deepEqual(
    splitSlots(modified.macros)[0],
    [
      72, 105, 1, 2, 224, 1, 2, 4, 1, 3, 4, 1, 3, 224, 1, 4, 50, 53, 48, 124,
      123,
    ],
  );
  assert.deepEqual(importVia(exportVia(modified, dict), p, dict), modified);
});
test("temporary lighting edits send runtime commands only", async () => {
  const d = new FakeDevice(),
    log = [],
    send = d.sendReport.bind(d);
  d.sendReport = (report, bytes) => {
    log.push(bytes[0]);
    return send(report, bytes);
  };
  const keyboard = new Keyboard(d);
  await keyboard.open();
  const before = await keyboard.lights(3),
    target = [...before];
  target[1] = 38;
  assert.deepEqual(
    await keyboard.setLights(3, target, before, { save: false }),
    target,
  );
  assert.deepEqual(
    await keyboard.setLights(3, before, target, { save: false }),
    before,
  );
  assert.ok(log.includes(7));
  assert.ok(!log.includes(9));
  await keyboard.close();
});

test("map comparison reads only keymap bytes and conditional writes check the same slot before and after", async () => {
  const d = new FakeDevice(), k = new Keyboard(d), commands = [];
  const send = d.sendReport.bind(d);
  d.sendReport = (id, bytes) => { commands.push([...bytes.slice(0, 6)]); return send(id, bytes); };
  await k.open();
  commands.length = 0;
  const map = await k.readMap();
  assert.equal(map.length, 384);
  assert.ok(commands.length > 0 && commands.every(([op]) => op === 18));
  commands.length = 0;
  d.map.set([0x78,0x00], 2 * 67);
  await assert.rejects(k.writeMap(67, 0x1b, 0x7801), /已改变/);
  assert.deepEqual(commands.map(c => c[0]), [4]);
  commands.length = 0;
  assert.equal(await k.writeMap(67, 0x1b, 0x7800), true);
  assert.deepEqual(commands.map(c => c.slice(0,4)), [[4,0,4,3],[5,0,4,3],[4,0,4,3]]);
  commands.length = 0;
  assert.equal(await k.writeMap(67, 0x1b, 0x7800), false);
  assert.deepEqual(commands.map(c => c[0]), [4]);
  await k.close();
});
