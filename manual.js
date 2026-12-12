// The standalone handbook is also the source for the in-app reader.
export function mountManual(dialog, opener, readLayers) {
  const article = dialog.querySelector("#manualArticle");
  const toc = dialog.querySelector("#manualToc");
  const select = dialog.querySelector("#manualSelect");
  const scroll = dialog.querySelector("#manualScroll");
  const notice = dialog.querySelector("#manualNotice");
  const chapters = new Map();
  let loading, active = "start", sampleBody, sampleCaption, sampleStory, returnFocus = false;

  function reflectUrl(chapter) {
    const url = new URL(location.href);
    if (chapter) url.searchParams.set("manual", chapter);
    else url.searchParams.delete("manual");
    if (url.href !== location.href) history.replaceState(history.state, "", url);
  }
  function refresh() {
    if (!dialog.open || active !== "layers" || !sampleBody) return;
    const body = article.querySelector("[data-layer-rows]");
    const caption = article.querySelector("[data-layer-source]");
    const story = article.querySelector("[data-layer-story]");
    const layers = readLayers();
    if (!layers) {
      body.replaceChildren(...sampleBody.cloneNode(true).children);
      caption.textContent = sampleCaption;
      story.textContent = sampleStory;
      return;
    }
    caption.textContent = "已连接 · 最近一次从这把 EVO75 读到的配置";
    const rows = layers.map((layer, n) => {
      const row = document.createElement("tr");
      const head = document.createElement("th");
      head.scope = "row";
      head.textContent = "第 " + n + " 层";
      row.append(head);
      for (const value of [layer.fn, layer.from.length ? layer.from.map(i => "第 " + i + " 层").join("、") : "无直接 Fn 入口", layer.d])
        row.insertCell().textContent = value;
      return row;
    });
    body.replaceChildren(...rows);
    const from = layers.findIndex(layer => layer.to !== undefined);
    if (from < 0) {
      story.textContent = "这次回读没有找到从较低层按住实体 Fn 进入较高层的配置。可以查看 Fn 的实际映射和其他换层键，再决定要编辑哪一层。";
    } else {
      const target = layers[from].to;
      story.textContent = `以这次回读为例，第 ${from} 层的 D 映射为「${layers[from].d}」。从第 ${from} 层按住 Fn 再按 D，会先查第 ${target} 层的 D，这里是「${layers[target].d}」。松开 Fn 后就退出这个临时层。`;
    }
  }
  function show(id) {
    active = chapters.has(id) ? id : "start";
    for (const [key, section] of chapters) section.hidden = key !== active;
    for (const button of toc.children) {
      if (button.value === active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
    select.value = active;
    refresh();
    scroll.scrollTop = 0;
    chapters.get(active).querySelector("h2").focus({ preventScroll: true });
    reflectUrl(active);
  }
  async function load() {
    const url = new URL("./manual.html", import.meta.url);
    url.search = new URL(import.meta.url).search;
    const response = await fetch(url);
    if (!response.ok) throw Error("无法载入手册");
    const doc = new DOMParser().parseFromString(await response.text(), "text/html");
    const sections = [...doc.querySelectorAll(".manual-article > [data-chapter]")];
    const sample = doc.querySelector("[data-layer-rows]");
    const caption = doc.querySelector("[data-layer-source]"), story = doc.querySelector("[data-layer-story]");
    if (!sample || !caption || !story || !sections.some(section => section.dataset.chapter === "start") ||
        !sections.every(section => section.querySelector("h2")))
      throw Error("手册内容不完整");
    sampleBody = sample.cloneNode(true);
    sampleCaption = caption.textContent;
    sampleStory = story.textContent;
    for (const source of sections) {
      const section = document.importNode(source, true);
      const id = section.dataset.chapter, heading = section.querySelector("h2");
      heading.tabIndex = -1;
      const button = document.createElement("button");
      button.type = "button";
      button.value = id;
      button.textContent = heading.textContent;
      button.onclick = () => show(id);
      toc.append(button);
      select.add(new Option(heading.textContent, id));
      chapters.set(id, section);
      article.append(section);
    }
  }
  async function open(id) {
    active = id || active;
    if (!dialog.open) {
      dialog.showModal();
      returnFocus = true;
    }
    notice.replaceChildren();
    try {
      if (!chapters.size) {
        notice.textContent = "正在打开手册…";
        loading ??= load();
        await loading;
      }
      if (dialog.open) { notice.replaceChildren(); show(active); }
    } catch {
      loading = null;
      notice.textContent = "手册暂时无法载入。";
      const retry = document.createElement("button");
      retry.textContent = "重新载入";
      retry.onclick = () => open(active);
      const standalone = document.createElement("a");
      standalone.href = opener.href;
      standalone.textContent = "打开独立文档";
      notice.append(" ", retry, " ", standalone);
    }
  }
  select.onchange = () => show(select.value);
  article.addEventListener("click", event => {
    const link = event.target.closest('a[href^="#guide-"]');
    if (!link) return;
    const id = link.hash.slice("#guide-".length);
    if (chapters.has(id)) { event.preventDefault(); show(id); }
  });
  opener.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || !dialog.showModal) return;
    event.preventDefault();
    open();
  });
  function finishClose() {
    if (dialog.open || !returnFocus) return;
    returnFocus = false;
    reflectUrl(null);
    opener.focus({ preventScroll: true });
  }
  function dismiss() {
    dialog.close();
    finishClose();
  }
  function requestClose(event) {
    event.preventDefault();
    dismiss();
  }
  dialog.querySelector("form").addEventListener("submit", requestClose);
  dialog.addEventListener("cancel", requestClose);
  dialog.addEventListener("close", finishClose);
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)
      dismiss();
  });
  const requested = new URL(location.href).searchParams.get("manual");
  if (requested && dialog.showModal) open(requested);
  return refresh;
}
