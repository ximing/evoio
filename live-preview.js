// Snapshot each zone at its first edit. VIA 0x07 changes runtime values;
// the explicit Save operation owns the separate 0x09 command.
export class LivePreview {
  constructor(keyboard, report) {
    this.keyboard = keyboard;
    this.report = report;
    this.original = new Map();
    this.pending = new Map();
    this.active = true;
    this.task = Promise.resolve();
  }
  select(channel, target) {
    if (!this.active) return;
    this.pending.set(channel, [...target]);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 70);
  }
  flush() {
    this.task = this.task
      .then(async () => {
        while (this.active && this.pending.size) {
          const [c, target] = this.pending.entries().next().value;
          this.pending.delete(c);
          const current = await this.keyboard.lights(c);
          if (!this.original.has(c)) this.original.set(c, current);
          const actual = await this.keyboard.setLights(c, target, current, {
            save: false,
          });
          if (actual.some((v, i) => v !== target[i]))
            throw Error("固件回读与所选参数不同");
          if (this.active) this.report("已同步到键盘", false);
        }
      })
      .catch((e) => {
        this.active = false;
        this.pending.clear();
        this.report("跟随中断：" + e.message, true);
      });
    return this.task;
  }
  async stop() {
    this.active = false;
    clearTimeout(this.timer);
    this.pending.clear();
    await this.task;
    for (const [c, target] of this.original) {
      const prev = await this.keyboard.lights(c);
      const restored = await this.keyboard.setLights(c, target, prev, {
        save: false,
      });
      if (restored.some((v, i) => v !== target[i]))
        throw Error("灯区恢复未通过回读，请重新连接检查");
      this.original.delete(c);
    }
  }
}
