export const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, "0");
export const todayISO = () => {
  const d = new Date();
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
};
// Chat bubbles. Always textContent, never innerHTML, so typed text can't inject code.
// actions: [[label, fn], ...] adds quick-reply buttons inside the bubble.
export function bubble(text, cls = "", actions = []) {
  const d = document.createElement("div");
  d.className = "m " + cls;
  const t = document.createElement("div");
  t.textContent = text;
  d.appendChild(t);
  if (actions.length) {
    const row = document.createElement("div");
    row.className = "qr";
    actions.forEach(([label, fn]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.addEventListener("click", () => fn(d));
      row.appendChild(b);
    });
    d.appendChild(row);
  }
  const f = $("feed");
  f.appendChild(d);
  f.scrollTop = f.scrollHeight;
  return d;
}

/* ---- dates and text helpers (Part 3) ---- */
export const parseISO = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const toISO = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
export const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return toISO(d); };
export const diffDays = (a, b) => Math.round((parseISO(a) - parseISO(b)) / 864e5);
export const fmtDate = s => s ? parseISO(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "–";
export const rs = n => "₹" + Number(n || 0).toLocaleString("en-IN");
export const norm = s => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
export const title = s => s.replace(/\b\p{L}/gu, c => c.toUpperCase());

/* ---- Part 4 ---- */
export const nowHM = () => { const d = new Date(); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
// Like bubble(), but holds a ready-made DOM node (used for attendance cards).
export function bubbleNode(node, cls = "") {
  const d = document.createElement("div");
  d.className = "m " + cls;
  d.appendChild(node);
  const f = $("feed");
  f.appendChild(d);
  f.scrollTop = f.scrollHeight;
  return d;
}

/* ---- Temporary access ---- */
export async function sha256hex(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
export function randomId(len) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(len)), x => A[x % 62]).join("");
}
export const fmtWhen = d => d.toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
