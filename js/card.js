import { h, avatar, chip } from "./ui.js";
import { statusOf } from "./store.js";
import { fmtDate, rs } from "./util.js";

// Subscription card shown after attendance. Returns {node, kind} where kind is ok | warn | bad.
export function attendanceCard(m, { sessionLabel, time, note, actions = [] }) {
  const s = statusOf(m), due = m.dueTotal || 0;
  const warns = [];
  if (s.kind === "expired" || s.kind === "expiring") warns.push("⚠ Plan " + s.text.charAt(0).toLowerCase() + s.text.slice(1));
  if (due > 0) warns.push("⚠ " + rs(due) + " due");
  const kind = s.kind === "expired" ? "bad" : (s.kind === "expiring" || due > 0) ? "warn" : "ok";

  const kv = (k, v) => [h("span", { class: "k" }, k), h("span", { class: "v" }, v)];
  const node = h("div", { class: "acard" },
    h("div", { class: "ahead" }, avatar(m, "mid"),
      h("div", { class: "grow" }, h("b", {}, m.name), h("small", {}, sessionLabel + " · " + time)),
      kind === "ok" ? chip("Active", "ok") : null),
    note ? h("div", { class: "anote" }, note) : null,
    warns.map(w => h("div", { class: "awarn " + (kind === "warn" && !w.includes("due") ? "w" : "b") }, w)),
    h("div", { class: "kv2" },
      kv("Plan", m.planName || "–"), kv("Start", fmtDate(m.startDate)), kv("Expiry", fmtDate(m.expiryDate)),
      kv("Days left", s.kind === "expired" ? "Expired" : s.left + (s.left === 1 ? " day" : " days")),
      kv("Dues", due > 0 ? rs(due) : "None")),
    actions.length ? h("div", { class: "qr" }, actions.map(([label, fn]) => h("button", { type: "button", onclick: e => fn(e.currentTarget) }, label))) : null);
  return { node, kind };
}
