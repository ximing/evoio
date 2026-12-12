const modifierCodes = {
  ControlLeft: "ctrlKey", ControlRight: "ctrlKey",
  AltLeft: "altKey", AltRight: "altKey",
  ShiftLeft: "shiftKey", ShiftRight: "shiftKey",
  MetaLeft: "metaKey", MetaRight: "metaKey",
};
const modifierFlags = [
  ["ctrlKey", "Ctrl"], ["altKey", "Alt / ⌥"], ["shiftKey", "Shift"], ["metaKey", "⌘ / Win"],
];

export function modifiers(event, except) {
  return modifierFlags.filter(([flag]) => flag !== except && event[flag]).map(([, label]) => label);
}
export function chord(event, nameForCode) {
  return [...modifiers(event, modifierCodes[event.code]), nameForCode(event.code) || "未知键"].join(" + ");
}

// Listeners exist only on the focused test button during one user-started trial.
export function listenForKey(button, click, nameForCode, onFinish) {
  button.focus({ preventScroll: true });
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const startedWith = click.detail ? modifiers(click) : null;
  const down = new Set();
  let observed = "", modifierOnly = "", settle;
  const deadline = setTimeout(() => stop("timeout"), 5000);
  function stop(reason = "cancel") {
    if (controller.signal.aborted) return;
    controller.abort();
    clearTimeout(deadline);
    clearTimeout(settle);
    onFinish({ reason, observed: observed || modifierOnly, startedWith });
  }
  button.addEventListener("keydown", event => {
    if (!event.isTrusted || document.hidden || !document.hasFocus()) return;
    event.preventDefault();
    if (event.repeat) return;
    clearTimeout(settle);
    down.add(event.code);
    if (modifierCodes[event.code]) modifierOnly = chord(event, nameForCode);
    else if (!observed) observed = chord(event, nameForCode);
  }, options);
  button.addEventListener("keyup", event => {
    if (!event.isTrusted) return;
    event.preventDefault();
    down.delete(event.code);
    if (!down.size && (observed || modifierOnly)) {
      clearTimeout(settle);
      settle = setTimeout(() => stop("release"), 110);
    }
  }, options);
  button.addEventListener("blur", () => stop("blur"), options);
  window.addEventListener("blur", () => stop("blur"), options);
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop("blur"); }, options);
  return stop;
}

export const referenceKey = "evoio.keymap-reference.v1";
export function makeReference(map, savedAt = new Date().toISOString()) {
  if (!Array.isArray(map) || map.length !== 384 ||
      !Array.from(map).every(v => Number.isInteger(v) && v >= 0 && v <= 65535) ||
      typeof savedAt !== "string" || !Number.isFinite(Date.parse(savedAt)))
    throw Error("键位对照数据无效，请从已连接的 EVO75 重新保存。");
  return { format: "evoio/keymap-reference/1", model: "36b0:30a9", savedAt, map: [...map] };
}
export function parseReference(text) {
  const ref = JSON.parse(text);
  if (ref?.format !== "evoio/keymap-reference/1" || ref.model !== "36b0:30a9" || !ref.savedAt)
    throw Error("键位对照格式不符。");
  return makeReference(ref.map, ref.savedAt);
}
export function differences(reference, actual) {
  return actual.flatMap((value, index) => reference[index] === value ? [] : [index]);
}

// Untouched draft slots follow the device. Explicit and imported pending edits survive a re-read.
export function reconcileMap(previous, actual, draft, edits) {
  for (let i = 0; i < actual.length; i++) {
    if (draft[i] === previous[i]) draft[i] = actual[i];
    if (edits.has(i)) {
      if (draft[i] === actual[i]) edits.delete(i);
      else edits.set(i, actual[i]);
    }
  }
}
