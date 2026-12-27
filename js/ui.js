// Tiny DOM helpers. Text is always added as text nodes, never as HTML.
let n = 0;
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "value") e.value = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    e.append(c instanceof Node ? c : String(c));
  }
  return e;
}
export function field(label, input) {
  const id = "f" + (++n);
  input.id = id;
  return h("div", { class: "f" }, h("label", { for: id }, label), input);
}
export function avatar(m, cls = "") {
  if (m.photoUrl) {
    const img = h("img", { class: "thumb " + cls, src: m.photoUrl, alt: m.name || "", loading: "lazy" });
    img.addEventListener("error", () => img.replaceWith(avatar({ name: m.name }, cls)));
    return img;
  }
  return h("div", { class: "thumb ph " + cls }, (m.name || "?").trim().charAt(0).toUpperCase());
}
export const chip = (text, kind) => h("span", { class: "chip " + kind }, text);
