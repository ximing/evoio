export function splitSlots(bytes) {
  const slots = [];
  let from = 0;
  for (let i = 0; i < bytes.length && slots.length < 16; i++)
    if (bytes[i] === 0) {
      slots.push(bytes.slice(from, i));
      from = i + 1;
    }
  if (slots.length !== 16) throw Error("宏缓冲区不完整");
  return slots;
}
export function replaceSlot(bytes, index, value) {
  const slots = splitSlots(bytes);
  slots[index] = value;
  const result = slots.flatMap((slot) => [...slot, 0]);
  if (result.length > bytes.length)
    throw Error("所有宏合计超过 " + bytes.length + " 字节");
  return result.concat(Array(bytes.length - result.length).fill(0));
}
export function parseMacro(text, raw) {
  if (raw) {
    if (!text.trim()) return [];
    return text
      .trim()
      .split(/\s+/)
      .map((s) => {
        if (!/^[\da-f]{2}$/i.test(s) || s === "00")
          throw Error("请输入空格分隔的非零两位十六进制字节");
        return parseInt(s, 16);
      });
  }
  return Array.from(text, (c) => {
    const n = c.codePointAt(0);
    if ((n < 32 && n !== 9 && n !== 10) || n > 126)
      throw Error("文字宏支持 ASCII、Tab 和换行，组合键请使用动作编辑");
    return n;
  });
}
