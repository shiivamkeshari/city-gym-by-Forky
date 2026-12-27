import { registerScreen, openScreen } from "./menu.js";
import { batchSelect, sessionFilter, batchName } from "./batch.js";
import { h, field, avatar, chip } from "./ui.js";
import { photoPicker } from "./photo.js";
import { rank } from "./search.js";
import { db, collection, getDocs, query, where, doc, writeBatch } from "./firebase.js";
import { loadAll, members, state, statusOf, payDue, updateInfo, inSession, safe } from "./store.js";
import { startRenewal, kindClass } from "./renewal.js";
import { fmtDate, rs, title } from "./util.js";

let pending = null;
export function initMembers() { registerScreen("members", render); }
// Opens the Members screen straight on one member's profile (used by the attendance card).
export function openProfile(id) { pending = id; openScreen("members"); }

async function render(c) {
  c.replaceChildren(h("p", { class: "stub" }, "Loading…"));
  try { await loadAll(); } catch (e) { c.replaceChildren(h("p", { class: "err" }, "Could not load: " + e.message)); return; }
  if (pending) {
    const m = state.members.get(pending); pending = null;
    if (m) return profile(c, m);
  }
  list(c);
}

function list(c) {
  const input = h("input", { type: "text", placeholder: "Search members…", autocomplete: "off" });
  const count = h("p", { class: "hint" });
  const out = h("div", { class: "list" });
  const refresh = h("button", { type: "button", class: "btn sec" }, "Refresh");
  refresh.addEventListener("click", async () => {
    refresh.disabled = true;
    try { await loadAll(true); show(); } catch (e) { count.textContent = "Could not refresh: " + e.message; }
    refresh.disabled = false;
  });
  const only = sessionFilter(() => show());
  const show = () => {
    const q = input.value.trim();
    const pool = members().filter(m => inSession(m, only.value));
    const all = q ? rank(q, pool).map(x => x.m) : pool.sort((a, b) => a.nameLower.localeCompare(b.nameLower));
    count.textContent = all.length + (q ? " found" : " members");
    out.replaceChildren(...all.slice(0, 200).map(m => {
      const s = statusOf(m);
      const b = h("button", { type: "button", class: "item" }, avatar(m), h("div", { class: "grow" }, h("b", {}, m.name),
        h("small", {}, (m.phone || "") + ((m.dueTotal || 0) > 0 ? (m.phone ? " · " : "") + rs(m.dueTotal) + " due" : ""))), chip(s.text, kindClass(s)));
      b.addEventListener("click", () => profile(c, m));
      return b;
    }));
    if (!all.length) out.append(h("p", { class: "stub" }, q ? "No member found." : "No members yet. Use the New button."));
  };
  input.addEventListener("input", show);
  c.replaceChildren(h("div", { class: "prow" }, input, refresh), only, count, out);
  show();
}

function profile(c, m) {
  const s = statusOf(m);
  const back = h("button", { type: "button", class: "link" }, "← All members");
  back.addEventListener("click", () => list(c));
  const phoneEl = m.phone ? h("a", { href: "tel:" + m.phone.replace(/[^\d+]/g, "") }, m.phone) : "No phone";
  const rows = [
    ["Session", batchName(m.batch)], ["Plan", m.planName], ["Started", fmtDate(m.startDate)], ["Expires", fmtDate(m.expiryDate)],
    ["Dues", (m.dueTotal || 0) > 0 ? rs(m.dueTotal) : "None"], ["Joined", fmtDate(m.joinDate)], ["Last visit", m.lastVisit ? fmtDate(m.lastVisit) : "–"]
  ];
  const renew = h("button", { type: "button", class: "btn" }, "Renew");
  renew.addEventListener("click", () => startRenewal(m.id));
  const edit = h("button", { type: "button", class: "btn sec" }, "Edit details");
  edit.addEventListener("click", () => editForm(c, m));

  const dueBox = h("div", { class: "card2" });
  if ((m.dueTotal || 0) > 0) {
    const amt = h("input", { type: "number", inputmode: "decimal", min: "0", step: "any", placeholder: "Amount received" });
    const msg = h("div", { class: "err" });
    const go = h("button", { type: "button", class: "btn" }, "Receive payment");
    go.addEventListener("click", async () => {
      const a = parseFloat(amt.value);
      if (!isFinite(a) || a <= 0) { msg.textContent = "Enter the amount."; return; }
      if (a > m.dueTotal) { msg.textContent = "Only " + rs(m.dueTotal) + " is due."; return; }
      go.disabled = true;
      try { await payDue(m, a); profile(c, m); } catch (e) { msg.textContent = e.message; go.disabled = false; }
    });
    dueBox.append(h("b", {}, "Due: " + rs(m.dueTotal)), amt, msg, go);
  }

  const hist = h("div", { class: "list" }, h("p", { class: "stub" }, "Loading history…"));
  loadHistory(m.id).then(items => {
    hist.replaceChildren(...(items.length ? items : [h("p", { class: "stub" }, "No history yet.")]));
  }).catch(e => hist.replaceChildren(h("p", { class: "err" }, "Could not load history: " + e.message)));

  c.replaceChildren(back,
    h("div", { class: "pcard" }, avatar(m, "big"), h("h2", {}, m.name), h("div", {}, phoneEl), chip(s.text, kindClass(s))),
    h("dl", { class: "kv" }, rows.map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)])),
    h("div", { class: "prow" }, renew, edit), (m.dueTotal || 0) > 0 ? dueBox : document.createDocumentFragment(),
    h("h3", {}, "History"), hist, deleteBox(c, m));
}

// Removes the member, their plan history and attendance. Payments stay so collection totals remain correct.
async function removeMember(id) {
  const snaps = await Promise.all(["subscriptions", "attendance"].map(n => getDocs(query(collection(db, n), where("memberId", "==", id)))));
  const refs = [...snaps.flatMap(s => s.docs.map(d => d.ref)), doc(db, "members", id)];
  for (let i = 0; i < refs.length; i += 450) {
    const b = writeBatch(db);
    refs.slice(i, i + 450).forEach(r => b.delete(r));
    await safe(b.commit());
  }
  state.members.delete(id);
}

function deleteBox(c, m) {
  const box = h("div", { class: "card2" });
  const start = () => {
    const del = h("button", { type: "button", class: "btn sec bad-text" }, "Delete member");
    del.addEventListener("click", confirmStep);
    box.replaceChildren(del);
  };
  const confirmStep = () => {
    const msg = h("div", { class: "err" });
    const yes = h("button", { type: "button", class: "btn sec bad-text" }, "Yes, delete");
    const no = h("button", { type: "button", class: "btn sec" }, "Cancel");
    no.addEventListener("click", start);
    yes.addEventListener("click", async () => {
      if (!navigator.onLine) { msg.textContent = "Connect to the internet to delete."; return; }
      yes.disabled = no.disabled = true; yes.textContent = "Deleting…";
      try { await removeMember(m.id); list(c); }
      catch (e) { msg.textContent = "Could not delete: " + e.message; yes.disabled = no.disabled = false; yes.textContent = "Yes, delete"; }
    });
    box.replaceChildren(h("p", {}, "Delete " + m.name + "? Their details, plan history and attendance will be removed permanently." +
      ((m.dueTotal || 0) > 0 ? " They still owe " + rs(m.dueTotal) + "." : "")), msg, h("div", { class: "prow" }, yes, no));
  };
  start();
  return box;
}

async function loadHistory(id) {
  const [subs, pays] = await Promise.all([
    getDocs(query(collection(db, "subscriptions"), where("memberId", "==", id))),
    getDocs(query(collection(db, "payments"), where("memberId", "==", id)))
  ]);
  const ev = [];
  subs.forEach(d => { const x = d.data(); ev.push({ k: x.startDate, el: h("div", { class: "item col" }, h("b", {}, (x.type === "new" ? "Joined: " : "Renewal: ") + x.planName),
    h("small", {}, fmtDate(x.startDate) + " to " + fmtDate(x.expiryDate) + " · price " + rs(x.price) + " · paid " + rs(x.paid) + (x.due > 0 ? " · due " + rs(x.due) : ""))) }); });
  pays.forEach(d => { const x = d.data(); if (x.kind === "due") ev.push({ k: x.date, el: h("div", { class: "item col" }, h("b", {}, "Due payment " + rs(x.amount)), h("small", {}, fmtDate(x.date))) }); });
  return ev.sort((a, b) => (a.k < b.k ? 1 : -1)).map(e => e.el);
}

function editForm(c, m) {
  const photo = photoPicker(m.photoUrl || "");
  const name = h("input", { type: "text", value: m.name });
  const phone = h("input", { type: "tel", inputmode: "tel", value: m.phone || "" });
  const batch = batchSelect(m.batch || "");
  const err = h("div", { class: "err" });
  const save = h("button", { type: "button", class: "btn big" }, "Save changes");
  const cancel = h("button", { type: "button", class: "btn sec" }, "Cancel");
  cancel.addEventListener("click", () => profile(c, m));
  save.addEventListener("click", async () => {
    const nm = title(name.value.trim().replace(/\s+/g, " "));
    if (nm.length < 2) { err.textContent = "Enter the member's name."; return; }
    const ph = phone.value.trim();
    if (ph && !/^\+?[\d\s-]{6,}$/.test(ph)) { err.textContent = "Phone number looks wrong."; return; }
    if (!batch.value) { err.textContent = "Choose Morning or Evening."; return; }
    save.disabled = true; save.textContent = "Saving…";
    try {
      const url = await photo.resolve();
      await updateInfo(m, { name: nm, phone: ph, photoUrl: url, batch: batch.value });
      profile(c, m);
    } catch (e) { err.textContent = e.message; save.disabled = false; save.textContent = "Save changes"; }
  });
  c.replaceChildren(photo.node, field("Name", name), field("Phone", phone), field("Session", batch), err, save, cancel);
}
