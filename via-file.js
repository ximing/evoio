import { parseMacro, replaceSlot, splitSlots } from "./macro.js";
const hex = (n) => "0x" + n.toString(16).padStart(4, "0");
function readCode(name, dict) {
  if (typeof name === "string" && /^0x[0-9a-f]{1,4}$/i.test(name))
    return Number(name);
  if (dict.has(name)) return dict.get(name);
  const m = /^MACRO0?([0-9]{1,2})$/.exec(name);
  if (m && +m[1] < 16) return dict.get("宏 M" + Number(m[1]));
  throw Error(
    "无法转换键码 " + name + "，请使用 EVO IO 完整备份或十六进制键码",
  );
}
function macroBytes(text, dict) {
  const result = [];
  for (let i = 0; i < text.length; ) {
    if (text.startsWith("\\{", i)) {
      result.push(123);
      i += 2;
      continue;
    }
    if (text[i] !== "{") {
      result.push(...parseMacro(text[i++], false));
      continue;
    }
    const end = text.indexOf("}", i + 1);
    if (end < 0) throw Error("宏动作缺少右括号");
    const command = text.slice(i + 1, end).trim();
    i = end + 1;
    if (/^\d{1,4}$/.test(command)) {
      result.push(1, 4, ...parseMacro(command, false), 124);
      continue;
    }
    const op = command[0] === "+" ? 2 : command[0] === "-" ? 3 : 1;
    const codes = (op === 1 ? command : command.slice(1))
      .split(",")
      .map((s) => readCode(s.trim(), dict));
    if (codes.some((v) => v < 1 || v > 255)) throw Error("宏动作需要基本按键");
    if (codes.length === 1) result.push(1, op, codes[0]);
    else if (op === 1) {
      for (const v of codes) result.push(1, 2, v);
      for (const v of codes.reverse()) result.push(1, 3, v);
    } else throw Error("按下和松开只接受一个键");
  }
  return result;
}
export function importVia(file, previous, dict) {
  if (
    file.vendorProductId !== 0x36b030a9 ||
    !Array.isArray(file.layers) ||
    file.layers.length !== 4 ||
    file.layers.some((l) => !Array.isArray(l) || l.length !== 96)
  )
    throw Error("文件与 EVO75 四层矩阵不匹配");
  const next = structuredClone(previous);
  next.map = file.layers.flat().map((n) => readCode(n, dict));
  if (file.macros) {
    if (
      file.macros.length !== 16 ||
      !file.macros.every((m) => typeof m === "string")
    )
      throw Error("宏槽数量不匹配");
    next.macros = file.macros.reduce(
      (b, m, i) => replaceSlot(b, i, macroBytes(m, dict)),
      Array(338).fill(0),
    );
  }
  return next;
}
export function exportVia(profile, dict) {
  const rev = new Map([...dict].map(([k, v]) => [v, k]));
  const name = (n) => {
    const k = rev.get(n);
    return k?.startsWith("宏 M")
      ? "MACRO" + String(n - 0x7700).padStart(2, "0")
      : (k ?? hex(n));
  };
  const macros = splitSlots(profile.macros).map((bytes) => {
    let out = "";
    for (let i = 0; i < bytes.length; ) {
      const v = bytes[i++];
      if (v !== 1) {
        out += v === 123 ? "\\{" : String.fromCharCode(v);
        continue;
      }
      const op = bytes[i++];
      if (op === 4) {
        const end = bytes.indexOf(124, i);
        if (end === -1) throw Error("未知延迟格式，请导出完整配置");
        out += "{" + String.fromCharCode(...bytes.slice(i, end)) + "}";
        i = end + 1;
      } else if (op >= 1 && op <= 3 && i < bytes.length)
        out += "{" + ["", "", "+", "-"][op] + name(bytes[i++]) + "}";
      else throw Error("未知宏动作，请导出完整配置");
    }
    return out;
  });
  return {
    name: "EVO75",
    vendorProductId: 0x36b030a9,
    layers: Array.from({ length: 4 }, (_, i) =>
      profile.map.slice(i * 96, i * 96 + 96).map(name),
    ),
    macros,
    encoders: [],
  };
}
