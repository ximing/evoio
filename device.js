// EVO75, VIA protocol 12. All operations use the vendor collection, report ID 0.
export const filter = {
  vendorId: 0x36b0,
  productId: 0x30a9,
  usagePage: 0xff60,
  usage: 0x61,
};
const word = (hi, lo) => hi * 256 + lo;
function keyAddress(index) {
  if (!Number.isInteger(index) || index < 0 || index >= 384) throw Error("键位超出 EVO75 的四层矩阵。");
  return [Math.floor(index / 96), Math.floor(index % 96 / 16), index % 16];
}
export function validate(p, { deviceRead = false } = {}) {
  const ints = (a, n, max) =>
    Array.isArray(a) &&
    a.length === n &&
    a.every((v) => Number.isInteger(v) && v >= 0 && v <= max);
  if (
    p?.format !== "evoio/1" ||
    p.model !== "36b0:30a9" ||
    !ints(p.map, 384, 65535) ||
    !ints(p.macros, 338, 255) ||
    (!deviceRead &&
      (p.macros.at(-1) !== 0 || p.macros.filter((v) => v === 0).length < 16))
  )
    throw Error("文件不是完整的 EVO75 配置");
  for (const c of [2, 3])
    if (!ints(p.light?.[c], 5, 255)) throw Error("灯区参数无效");
  return p;
}
export class Keyboard {
  constructor(device) {
    this.device = device;
    this.closed = false;
  }
  async open() {
    await this.device.open();
    try {
      const version = await this.cmd([1]);
      if (word(version[1], version[2]) !== 12)
        throw Error("仅支持 VIA 协议 12");
      const layers = (await this.cmd([17]))[1],
        slots = (await this.cmd([12]))[1],
        size = await this.cmd([13]);
      if (layers !== 4 || slots !== 16 || word(size[1], size[2]) !== 338)
        throw Error("此固件的矩阵或宏容量与 EVO75 定义不同");
    } catch (e) {
      await this.close();
      throw e;
    }
  }
  async close() {
    this.closed = true;
    this.cancel?.();
    if (this.device.opened) await this.device.close();
  }
  async cmd(bytes, echo = bytes.length) {
    if (this.closed || this.cancel) throw Error("设备已断开或正在通信");
    const packet = new Uint8Array(32);
    packet.set(bytes);
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (err, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.cancel = null;
        this.device.removeEventListener("inputreport", received);
        err ? reject(err) : resolve(value);
      };
      const received = (e) => {
        const r = new Uint8Array(
          e.data.buffer,
          e.data.byteOffset,
          e.data.byteLength,
        );
        if (e.reportId !== 0 || r.length !== 32) return;
        if (r[0] === 255) return finish(Error("固件不支持此指令"));
        if (bytes.slice(0, echo).every((v, i) => r[i] === v)) finish(null, r);
      };
      const timer = setTimeout(() => {
        this.closed = true;
        finish(Error("USB 响应超时，请重新连接并读取配置"));
      }, 1800);
      this.cancel = () => finish(Error("USB 已断开"));
      this.device.addEventListener("inputreport", received);
      this.device.sendReport(0, packet).catch((e) => {
        if (this.cancel) finish(e);
      });
    });
  }
  async readBytes(op, n) {
    const bytes = [];
    for (let i = 0; i < n; i += 28) {
      const size = Math.min(28, n - i);
      const r = await this.cmd([op, i >> 8, i & 255, size]);
      bytes.push(...r.slice(4, 4 + size));
    }
    return bytes;
  }
  async lights(channel) {
    const values = [];
    for (const field of [1, 2, 3, 4]) {
      const r = await this.cmd([8, channel, field]);
      values.push(r[3]);
      if (field === 4) values.push(r[4]);
    }
    return values; // brightness, mode, speed, hue, saturation
  }
  async readMap() {
    const bytes = await this.readBytes(18, 768);
    return Array.from({ length: 384 }, (_, i) => word(bytes[i * 2], bytes[i * 2 + 1]));
  }
  async read() {
    const light = { 2: await this.lights(2), 3: await this.lights(3) };
    return validate(
      {
        format: "evoio/1",
        model: "36b0:30a9",
        light,
        map: await this.readMap(),
        macros: await this.readBytes(14, 338),
      },
      { deviceRead: true },
    );
  }
  async setLights(c, target, prev, { save = true } = {}) {
    for (const i of [1, 0, 2, 3]) {
      if (target[i] === prev[i] && (i !== 3 || target[4] === prev[4])) continue;
      await this.cmd(
        [7, c, i + 1, ...(i === 3 ? target.slice(3) : [target[i]])],
        3,
      );
    }
    if (save) await this.cmd([9, c], 2);
    return this.lights(c);
  }
  async readKey(index) {
    const r = await this.cmd([4, ...keyAddress(index)]);
    return word(r[4], r[5]);
  }
  async writeMap(index, code, expected) {
    const addr = keyAddress(index);
    if (!Number.isInteger(code) || code < 0 || code > 65535) throw Error("键码必须为 16 位整数。");
    if (expected !== undefined) {
      const actual = await this.readKey(index);
      if (actual === code) return false;
      if (actual !== expected) throw Error("键盘上的这个位置已改变，请到「键盘测试」重新读取键位后再确认。");
    }
    await this.cmd([5, ...addr, code >> 8, code & 255], 4);
    if (await this.readKey(index) !== code) throw Error("按键回读不一致");
    return true;
  }
  async writeMacros(bytes) {
    const send = (i, chunk) =>
      this.cmd([15, i >> 8, i & 255, chunk.length, ...chunk], 4);
    // QMK treats the final byte as a validity marker during multi-packet writes.
    await send(bytes.length - 1, [255]);
    for (let i = 0; i < bytes.length - 1; i += 28)
      await send(i, bytes.slice(i, Math.min(i + 28, bytes.length - 1)));
    await send(bytes.length - 1, [0]);
    const actual = await this.readBytes(14, 338);
    if (actual.some((v, i) => v !== bytes[i])) throw Error("宏回读不一致");
  }
}
