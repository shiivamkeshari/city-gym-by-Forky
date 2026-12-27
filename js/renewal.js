import { registerScreen, openScreen, closeScreen } from "./menu.js";
import { h } from "./ui.js";
import { avatar, chip } from "./ui.js";
import { sessionFilter } from "./batch.js";
import { planBlock } from "./planblock.js";
import { rank } from "./search.js";
import { loadAll, members, state, renewMember, statusOf, renewalStart, inSession } from "./store.js";
import { bubble, addDays, fmtDate, rs } from "./util.js";

let preselect = null;
export function startRenewal(id) { preselect = id; openScreen("renewal"); }
export function initRenewal() { registerScreen("renewal", render); }

export const kindClass = s => (s.kind === "expired" ? "bad" : s.kind === "expiring" ? "warn" : "ok");

async function render(c) {
  c.replaceChildren(h("p", { class: "stub" }, "Loading…"));
  try { await loadAll(); } catch (e) { c.replaceChildren(h("p", { class: "err" }, "Could not load: " + e.message)); return; }
  if (preselect) {
    const m = state.members.get(preselect); preselect = null;
    if (m) return form(c, m);
  }
  search(c);
}

function search(c) {
  const input = h("input", { type: "text", placeholder: "Search member name…", autocomplete: "off" });
  const out = h("div", { class: "list" });
  const only = sessionFilter(() => show());
  const show = () => {
    const q = input.value.trim();
    const r = q ? rank(q, members().filter(m => inSession(m, only.value))).slice(0, 8) : [];
    out.replaceChildren(...(q && !r.length ? [h("p", { class: "stub" }, "No member found. Check the spelling or use the New button.")] : r.map(({ m }) => {
      const s = statusOf(m);
      const b = h("button", { type: "button", class: "item" }, avatar(m), h("div", { class: "grow" }, h("b", {}, m.name), h("small", {}, m.phone || "")), chip(s.text, kindClass(s)));
      b.addEventListener("click", () => form(c, m));
      return b;
    })));
  };
  input.addEventListener("input", show);
  c.replaceChildren(h("p", { class: "hint" }, "Who is renewing?"), only, input, out);
  setTimeout(() => input.focus(), 50);
}

function form(c, m) {
  const start = renewalStart(m, addDays);
  const s = statusOf(m);
  const block = planBlock(() => start);
  const err = h("div", { class: "err" });
  const btn = h("button", { type: "button", class: "btn big" }, "Save renewal");
  btn.addEventListener("click", async () => {
    err.textContent = "";
    const v = block.values();
    if (v.error) { err.textContent = v.error; return; }
    btn.disabled = true; btn.textContent = "Saving…";
    try {
      const { res } = await renewMember(m, v);
      bubble("✓ " + m.name + " renewed · " + v.plan.name + " · expires " + fmtDate(v.expiry) + "\nPaid " + rs(v.paid) +
        (v.due > 0 ? " · ⚠ " + rs(v.due) + " due now" : "") + ((m.dueTotal || 0) > 0 ? "\nTotal due: " + rs(m.dueTotal) : "") +
        (res === "pending" ? "\n(Saved on this device. It will sync when you are online.)" : ""), (m.dueTotal || 0) > 0 ? "bad" : "");
      closeScreen(false);
    } catch (e) { err.textContent = e.message; btn.disabled = false; btn.textContent = "Save renewal"; }
  });
  c.replaceChildren(
    h("div", { class: "item static" }, avatar(m), h("div", { class: "grow" }, h("b", {}, m.name), h("small", {}, m.planName + " · until " + fmtDate(m.expiryDate))), chip(s.text, kindClass(s))),
    (m.dueTotal || 0) > 0 ? h("p", { class: "err" }, "⚠ Existing due: " + rs(m.dueTotal)) : document.createDocumentFragment(),
    h("p", { class: "hint" }, "New period starts " + fmtDate(start) + (m.expiryDate >= start ? "" : " (today, since the plan expired)") + "."),
    block.node, err, btn);
}
