import { registerScreen } from "./menu.js";
import { h, avatar, chip } from "./ui.js";
import { db, collection, getDocs, query, where } from "./firebase.js";
import { loadAll, members, state, statusOf, inSession, EXPIRING_DAYS } from "./store.js";
import { sessionFilter } from "./batch.js";
import * as session from "./session.js";
import { rank } from "./search.js";
import { openProfile } from "./members.js";
import { startRenewal, kindClass } from "./renewal.js";
import { todayISO, toISO, diffDays, fmtDate, rs } from "./util.js";

const opt = (v, t) => h("option", { value: v }, t);
const note = t => h("p", { class: "stub" }, t);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const LIMIT = 300;

function monthRange(ym) {
  if (!ym) return [null, null];
  const [y, m] = ym.split("-").map(Number);
  return [ym + "-01", toISO(new Date(y, m, 0))];
}

// Wraps a screen: shows Loading…, loads members once, then calls build(container).
let only = "all";
const mine = () => members().filter(m => inSession(m, only));
function screen(fn, filter = true) {
  return async c => {
    c.replaceChildren(note("Loading…"));
    try { await loadAll(); } catch (e) { c.replaceChildren(h("p", { class: "err" }, "Could not load: " + e.message)); return; }
    if (!filter) return fn(c);
    const box = h("div");
    const pick = sessionFilter(() => { only = pick.value; fn(box); });
    only = pick.value;
    c.replaceChildren(pick, box);
    fn(box);
  };
}

// One member row. Tapping it opens the profile. opts: sub (second line), renew (show Renew button), right (extra node)
function mrow(m, { sub = "", renew = false, right = null } = {}) {
  const s = statusOf(m);
  const row = h("div", { class: "item", role: "button", tabindex: "0" }, avatar(m),
    h("div", { class: "grow" }, h("b", {}, m.name), h("small", {}, sub || m.phone || "")),
    right || chip(s.text, kindClass(s)));
  if (renew) {
    const b = h("button", { type: "button", class: "btn sec" }, "Renew");
    b.addEventListener("click", () => startRenewal(m.id));
    row.append(b);
  }
  const open = e => { if (e.target.closest && e.target.closest("button")) return; openProfile(m.id); };
  row.addEventListener("click", open);
  row.addEventListener("keydown", e => { if (e.key === "Enter") open(e); });
  return row;
}
const rows = (items, empty) => h("div", { class: "list" }, items.length ? items.slice(0, LIMIT) : [note(empty)]);
const more = n => (n > LIMIT ? note("Showing the first " + LIMIT + " of " + n + ". Use Backup and export for the full list.") : document.createDocumentFragment());

/* ---------- Attendance sheet ---------- */
function attendanceSheet(c) {
  const mode = h("select", {}, opt("day", "By date"), opt("month", "By month"));
  const day = h("input", { type: "date", value: todayISO() });
  const mon = h("input", { type: "month", value: todayISO().slice(0, 7) });
  const sess = h("select", {}, opt("all", "Morning and evening"), opt("morning", "Morning"), opt("evening", "Evening"));
  sess.value = session.current() || "all";
  const out = h("div");
  let token = 0;
  async function load() {
    day.hidden = mode.value !== "day"; mon.hidden = mode.value !== "month";
    const [a, b] = mode.value === "day" ? [day.value, day.value] : monthRange(mon.value);
    if (!a) { out.replaceChildren(note("Choose a date.")); return; }
    const my = ++token;
    out.replaceChildren(note("Loading…"));
    try {
      const snap = await getDocs(query(collection(db, "attendance"), where("date", ">=", a), where("date", "<=", b)));
      if (my !== token) return;
      let data = snap.docs.map(d => d.data());
      if (sess.value !== "all") data = data.filter(r => r.session === sess.value);
      const morning = data.filter(r => r.session === "morning").length, evening = data.filter(r => r.session === "evening").length;
      const unique = new Set(data.map(r => r.memberId)).size;
      const summary = h("p", { class: "hint" }, "Morning " + morning + " · Evening " + evening + " · " + unique + " different members");
      if (mode.value === "day") {
        data.sort((x, y) => (x.session === y.session ? (x.time < y.time ? -1 : 1) : x.session < y.session ? 1 : -1));
        out.replaceChildren(summary, rows(data.map(r => {
          const el = h("button", { type: "button", class: "item" }, h("div", { class: "grow" }, h("b", {}, r.memberName), h("small", {}, cap(r.session) + " · " + r.time)));
          el.addEventListener("click", () => openProfile(r.memberId));
          return el;
        }), "No attendance on this date."), more(data.length));
      } else {
        const per = new Map(), perDay = new Map();
        data.forEach(r => {
          const p = per.get(r.memberId) || { id: r.memberId, name: r.memberName, n: 0 }; p.n++; per.set(r.memberId, p);
          perDay.set(r.date, (perDay.get(r.date) || 0) + 1);
        });
        const people = [...per.values()].sort((x, y) => y.n - x.n || x.name.localeCompare(y.name));
        const dayList = [...perDay.entries()].sort((x, y) => (x[0] < y[0] ? 1 : -1));
        out.replaceChildren(summary,
          h("h3", {}, "Visits per member"),
          rows(people.map(p => { const el = h("button", { type: "button", class: "item" }, h("div", { class: "grow" }, h("b", {}, p.name)), h("b", {}, p.n + (p.n === 1 ? " visit" : " visits"))); el.addEventListener("click", () => openProfile(p.id)); return el; }), "No attendance this month."), more(people.length),
          h("h3", {}, "Visits per day"),
          rows(dayList.map(([d, n]) => h("div", { class: "item" }, h("div", { class: "grow" }, h("b", {}, fmtDate(d))), h("b", {}, String(n)))), "No attendance this month."));
      }
    } catch (e) { out.replaceChildren(h("p", { class: "err" }, "Could not load: " + e.message)); }
  }
  [mode, day, mon, sess].forEach(el => el.addEventListener("change", load));
  c.replaceChildren(h("div", { class: "row2" }, mode, sess), day, mon, out);
  load();
}

/* ---------- Subscription sheet ---------- */
function subscriptionSheet(c) {
  const input = h("input", { type: "text", placeholder: "Search members…", autocomplete: "off" });
  const count = h("p", { class: "hint" });
  const out = h("div");
  const show = () => {
    const q = input.value.trim();
    const list = q ? rank(q, mine()).map(x => x.m) : mine().sort((a, b) => (a.expiryDate < b.expiryDate ? -1 : 1));
    count.textContent = list.length + " members, soonest expiry first";
    out.replaceChildren(rows(list.map(m => {
      const s = statusOf(m);
      return mrow(m, { sub: (m.planName || "–") + " · " + fmtDate(m.startDate) + " to " + fmtDate(m.expiryDate) + ((m.dueTotal || 0) > 0 ? " · " + rs(m.dueTotal) + " due" : "") });
    }), "No members yet."), more(list.length));
  };
  input.addEventListener("input", show);
  c.replaceChildren(input, count, out);
  show();
}

/* ---------- Expired / Expiring / Dues / Inactive ---------- */
function expired(c) {
  const list = mine().filter(m => statusOf(m).kind === "expired").sort((a, b) => (a.expiryDate < b.expiryDate ? 1 : -1));
  c.replaceChildren(h("p", { class: "hint" }, list.length + " expired. Most recent first."),
    rows(list.map(m => mrow(m, { sub: (m.phone ? m.phone + " · " : "") + "ended " + fmtDate(m.expiryDate) + ((m.dueTotal || 0) > 0 ? " · " + rs(m.dueTotal) + " due" : ""), renew: true })), "No expired members. 🎉"), more(list.length));
}

function expiring(c) {
  const days = h("select", {}, [3, 7, 14, 30].map(n => h("option", { value: n, selected: n === EXPIRING_DAYS }, "Next " + n + " days")));
  const out = h("div");
  const show = () => {
    const n = +days.value;
    const list = mine().filter(m => { const l = diffDays(m.expiryDate, todayISO()); return l >= 0 && l <= n; }).sort((a, b) => (a.expiryDate < b.expiryDate ? -1 : 1));
    out.replaceChildren(h("p", { class: "hint" }, list.length + " expiring in the next " + n + " days."),
      rows(list.map(m => mrow(m, { sub: (m.phone ? m.phone + " · " : "") + "ends " + fmtDate(m.expiryDate), renew: true })), "Nobody is expiring in this time."), more(list.length));
  };
  days.addEventListener("change", show);
  c.replaceChildren(days, out);
  show();
}

function dues(c) {
  const list = mine().filter(m => (m.dueTotal || 0) > 0).sort((a, b) => b.dueTotal - a.dueTotal);
  const total = list.reduce((s, m) => s + m.dueTotal, 0);
  c.replaceChildren(h("p", { class: "hint" }, list.length + " members owe " + rs(total) + ". Tap a member to receive payment."),
    rows(list.map(m => mrow(m, { sub: m.phone || "", right: h("b", { class: "bad-text" }, rs(m.dueTotal)) })), "No pending dues. 🎉"), more(list.length));
}

function inactive(c) {
  const onlyActive = h("input", { type: "checkbox" });
  const out = h("div");
  const show = () => {
    const t = todayISO();
    const list = mine().map(m => ({ m, gone: diffDays(t, m.lastVisit || m.joinDate || m.startDate) }))
      .filter(x => x.gone >= 7 && (!onlyActive.checked || statusOf(x.m).kind !== "expired"))
      .sort((a, b) => b.gone - a.gone);
    out.replaceChildren(h("p", { class: "hint" }, list.length + " members absent for 7 days or more."),
      rows(list.map(({ m, gone }) => mrow(m, { sub: (m.phone ? m.phone + " · " : "") + (m.lastVisit ? "last visit " + fmtDate(m.lastVisit) : "never visited"), right: h("b", {}, gone + " days") })), "Everyone has visited in the last 7 days. 🎉"), more(list.length));
  };
  onlyActive.addEventListener("change", show);
  c.replaceChildren(h("label", { class: "chk" }, onlyActive, " Only members whose plan is still active"), out);
  show();
}

/* ---------- Collection ---------- */
function collection_(c) {
  const mode = h("select", {}, opt("day", "Daily"), opt("month", "Monthly"));
  const day = h("input", { type: "date", value: todayISO() });
  const mon = h("input", { type: "month", value: todayISO().slice(0, 7) });
  const out = h("div");
  let token = 0;
  async function load() {
    day.hidden = mode.value !== "day"; mon.hidden = mode.value !== "month";
    const [a, b] = mode.value === "day" ? [day.value, day.value] : monthRange(mon.value);
    if (!a) { out.replaceChildren(note("Choose a date.")); return; }
    const my = ++token;
    out.replaceChildren(note("Loading…"));
    try {
      const snap = await getDocs(query(collection(db, "payments"), where("date", ">=", a), where("date", "<=", b)));
      if (my !== token) return;
      const p = snap.docs.map(d => d.data()).filter(x => inSession(state.members.get(x.memberId) || {}, only));
      const sum = f => p.filter(f).reduce((s, x) => s + (x.amount || 0), 0);
      const total = sum(() => true), plan = sum(x => x.kind === "plan"), due = sum(x => x.kind === "due");
      const owed = mine().reduce((s, m) => s + (m.dueTotal || 0), 0);
      const head = h("div", { class: "card2" }, h("b", {}, "Collected: " + rs(total)),
        h("p", { class: "hint" }, "Plans " + rs(plan) + " · Due payments " + rs(due) + " · " + p.length + " payments"),
        h("p", { class: "hint" }, "Still owed: " + rs(owed)));
      if (mode.value === "day") {
        p.sort((x, y) => (x.createdAt && y.createdAt ? y.createdAt.seconds - x.createdAt.seconds : 0));
        out.replaceChildren(head, rows(p.map(x => h("div", { class: "item" }, h("div", { class: "grow" }, h("b", {}, x.memberName), h("small", {}, x.kind === "due" ? "Due payment" : "Plan payment")), h("b", {}, rs(x.amount)))), "No payments on this date."), more(p.length));
      } else {
        const per = new Map();
        p.forEach(x => per.set(x.date, (per.get(x.date) || 0) + (x.amount || 0)));
        const list = [...per.entries()].sort((x, y) => (x[0] < y[0] ? 1 : -1));
        out.replaceChildren(head, rows(list.map(([d, n]) => h("div", { class: "item" }, h("div", { class: "grow" }, h("b", {}, fmtDate(d))), h("b", {}, rs(n)))), "No payments this month."));
      }
    } catch (e) { out.replaceChildren(h("p", { class: "err" }, "Could not load: " + e.message)); }
  }
  [mode, day, mon].forEach(el => el.addEventListener("change", load));
  c.replaceChildren(mode, day, mon, out);
  load();
}

export function initReports() {
  registerScreen("attendance-sheet", screen(attendanceSheet, false));
  registerScreen("subscriptions", screen(subscriptionSheet));
  registerScreen("expired", screen(expired));
  registerScreen("expiring", screen(expiring));
  registerScreen("dues", screen(dues));
  registerScreen("inactive", screen(inactive));
  registerScreen("collection", screen(collection_));
}
