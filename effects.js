// Spatial approximations for the on-screen EVO75, sampled once per key.
export const keyNames =
  "关闭 单色常亮 字母与修饰键 上下渐变 左右渐变 呼吸 饱和光带 明暗光带 饱和风车 明暗风车 饱和螺旋 明暗螺旋 全盘轮色 横向流彩 纵向流彩 环形收束 双环收束 彩虹折线 旋转风车 彩色螺旋 双灯塔 彩虹灯塔 彩虹风车 花朵绽放 雨滴 糖豆雨滴 色相呼吸 色相摆动 色相波浪 像素流 数字雨 单键响应 宽域响应 多点宽域 十字响应 多点十字 交汇响应 多点交汇 水波 多重水波 单色水波 单色多重水波 星光 双颜色星光 双饱和度星光 河流".split(
    " ",
  );
export const stripNames =
  "关闭 彩虹波浪 单色波浪 双色波浪 固定色段 定向波浪 光谱循环 呼吸 混色呼吸 常亮 熄灭".split(
    " ",
  );
const wave = (n) => (1 + Math.sin(n)) / 2;
const noise = (n) => {
  const v = Math.sin(n * 78.233) * 43758.54;
  return v - Math.floor(v);
};
export function sample(id, x, y, t, hits, base, sat, strip = false) {
  let hue = base,
    level = 1,
    saturation = sat;
  const dx = x - 8,
    dy = y - 2.6,
    r = Math.hypot(dx, dy),
    a = Math.atan2(dy, dx),
    seed = x * 19 + y * 43;
  if (strip) {
    if (id === 0 || id === 10) level = 0;
    else if (id === 1) hue += x * 26 + t * 65;
    else if (id === 2 || id === 5)
      level = 0.15 + 0.85 * wave(x * (id === 2 ? 0.8 : 1.9) - t * 2);
    else if (id === 3 || id === 8) {
      hue += 120 * wave(x * 0.8 + t);
      level = id === 8 ? wave(t) : 1;
    } else if (id === 4) hue += Math.floor(x / 4) * 35;
    else if (id === 6) hue += t * 55;
    else if (id === 7) level = wave(t * 2);
  } else if (id === 0) level = 0;
  else if (id === 2) hue += y < 1 || y > 4.9 || x < 1 || x > 13 ? 90 : 0;
  else if (id === 3 || id === 4) hue += id === 3 ? y * 25 : x * 10;
  else if (id === 5) level = 0.1 + 0.9 * wave(t * 1.8);
  else if (id >= 6 && id <= 11) {
    const phase = id < 8 ? x * 0.7 : id < 10 ? a * 3 : a * 3 + r;
    const v = wave(phase - t * 2);
    if (id % 2 === 0) saturation *= v;
    else level = 0.08 + 0.92 * v;
  } else if (id >= 12 && id <= 23) {
    const p = [
      0,
      x * 0.7,
      y,
      r,
      r * 2,
      Math.abs(dy) + x,
      a * 3,
      a * 3 + r,
      a * 2,
      a * 2 + r * 0.3,
      a * 5,
      Math.sin(a * 5) + r,
    ][id - 12];
    hue += (p - t) * 48;
    if (id === 20 || id === 21 || id === 23)
      level = 0.2 + 0.8 * wave(p - t * 2);
  } else if (id === 24 || id === 25 || (id >= 42 && id <= 44)) {
    level =
      0.06 +
      0.94 * Math.pow(wave(seed + t * (1 + noise(seed) * 2)), id < 26 ? 5 : 14);
    if (id === 25 || id === 43) hue += noise(seed) * 155;
    if (id === 44) saturation *= noise(seed);
  } else if (id >= 26 && id <= 28)
    hue += 100 * wave(t + (id === 28 ? x * 0.4 : 0)) * (id === 27 ? 1.7 : 1);
  else if (id === 29 || id === 30) {
    const p = id === 30 ? y - t * 2 + noise(x) * 20 : x - t * 2 + noise(y) * 20;
    level = 0.05 + 0.95 * Math.pow(wave(p), 5);
    if (id === 30) hue = 135;
  } else if (id >= 31 && id <= 41) {
    level = 0.025;
    const multi = [33, 35, 37, 39, 41].includes(id);
    for (const hit of multi ? hits : hits.slice(-1)) {
      const age = (performance.now() - hit.when) / 1000;
      if (age > 2) continue;
      const xx = Math.abs(x - hit.x),
        yy = Math.abs(y - hit.y),
        distance = Math.hypot(xx, yy);
      const spread =
        id === 31
          ? distance < 0.55
            ? 1
            : 0
          : id <= 33
            ? Math.exp(-distance * 0.65)
            : id <= 35
              ? Math.exp(-Math.min(xx, yy) * 4 - distance * 0.16)
              : id <= 37
                ? Math.exp(
                    -Math.min(xx, yy, Math.abs(xx - yy)) * 3 - distance * 0.2,
                  )
                : Math.exp(-Math.abs(distance - age * 7) * 1.8);
      level = Math.max(level, spread * Math.exp(-age * 1.6));
      if (id === 38 || id === 39) hue += distance * 22;
    }
  } else if (id === 45) {
    hue += x * 9 + Math.sin(y + x * 0.5 - t) * 55;
    level = 0.5 + 0.5 * wave(x + y - t);
  }
  return { hue: ((hue % 360) + 360) % 360, saturation, level };
}
