import { db, doc, getDoc, writeBatch, serverTimestamp } from "./firebase.js";
import { loadAll, members, safe, inSession } from "./store.js";
import { rank, decide } from "./search.js";
import * as session from "./session.js";
import { bubble, bubbleNode, todayISO, nowHM } from "./util.js";
import { attendanceCard } from "./card.js";
import { startRenewal } from "./renewal.js";
import { openProfile } from "./members.js";

const marked = new Map();            // attendance id → time, so repeats don't need a database read
let queue = Promise.resolve();       // names are handled strictly in the order they were sent

const fail = (name, e) => bubble("Could not mark “" + name + "”: " + ((e && e.message) || e), "bad");

// Entry point from chat.js. Several names can be sent at once, separated by commas or new lines.
export function markAttendance(text) {
  text.split(/[\n,]+/).map(s => s.trim()).filter(Boolean).forEach(name => {
    queue = queue.then(() => one(name)).catch(e => fail(name, e));
  });
}

async function one(name) {
  try { await loadAll(); }
  catch (e) { bubble("Could not load members: " + e.message + ". Check your internet and try again.", "bad"); return; }
  const sess = session.current();
  const d = decide(rank(name, members().filter(m => inSession(m, sess))));
  const other = d.none && decide(rank(name, members()));
  if (other && !other.none) {
    const list = other.pick ? [other.pick] : other.many;
    bubble("“" + name + "” is not in the " + session.label(sess) + " session.", "bad",
      list.map(m => [m.name + " · switch to " + session.label(m.batch) + " and mark", b => {
        const r = b.querySelector(".qr"); if (r) r.remove();
        session.set(m.batch);
        mark(m).catch(e => fail(m.name, e));
      }]));
    return;
  }
  if (d.none) { bubble("No member found for “" + name + "”. Check the spelling, or use New to add them.", "bad"); return; }
  if (d.pick) return mark(d.pick);
  bubble("More than one member matches “" + name + "”. Pick one:", "",
    d.many.map(m => [m.name + (m.phone ? " · " + m.phone : ""), b => {
      const r = b.querySelector(".qr"); if (r) r.remove();
      mark(m).catch(e => fail(m.name, e));
    }]));
}

async function mark(m) {
  const sess = session.current();
  if (!sess) { bubble("Choose a session first: type morning or evening.", "bad"); return; }
  if (!inSession(m, sess)) { bubble(m.name + " is in the " + session.label(m.batch) + " session. Type " + m.batch + " to switch.", "bad"); return; }
  const date = todayISO(), id = date + "_" + sess + "_" + m.id, ref = doc(db, "attendance", id);
  const sLabel = session.label(sess);

  let prior = marked.get(id) || null;
  if (!prior) {
    try { const snap = await getDoc(ref); if (snap.exists()) prior = snap.data().time || "earlier"; }
    catch (e) { /* offline: cannot check, carry on */ }
  }
  const actionsFor = fresh => {
    const a = [];
    const st = m.expiryDate < date ? "expired" : "";
    if (st || (m.dueTotal || 0) > 0 || m.expiryDate <= addSeven(date)) a.push(["Renew", () => startRenewal(m.id)]);
    a.push(["Profile", () => openProfile(m.id)]);
    if (fresh) a.push(["Undo", btn => undo(m, ref, id, prevVisit, btn)]);
    return a;
  };
  const prevVisit = m.lastVisit || "";

  if (prior) {
    marked.set(id, prior);
    const { node, kind } = attendanceCard(m, { sessionLabel: sLabel, time: prior, note: "Already marked in this session at " + prior, actions: actionsFor(false) });
    bubbleNode(node, "cardb " + kind);
    return;
  }

  const time = nowHM();
  const b = writeBatch(db);
  b.set(ref, { date, session: sess, memberId: m.id, memberName: m.name, time, createdAt: serverTimestamp() });
  b.update(doc(db, "members", m.id), { lastVisit: date });
  const res = await safe(b.commit());
  m.lastVisit = date;
  marked.set(id, time);
  const { node, kind } = attendanceCard(m, {
    sessionLabel: sLabel, time,
    note: res === "pending" ? "Saved on this device. It will sync when you are online." : "",
    actions: actionsFor(true)
  });
  bubbleNode(node, "cardb " + kind);
}

function addSeven(date) {
  const [y, mo, d] = date.split("-").map(Number);
  const x = new Date(y, mo - 1, d + 7);
  return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
}

// Removes a wrong mark (for example a misspelled name matched the wrong person).
async function undo(m, ref, id, prevVisit, btn) {
  btn.disabled = true;
  try {
    const b = writeBatch(db);
    b.delete(ref);
    b.update(doc(db, "members", m.id), { lastVisit: prevVisit });
    await safe(b.commit());
    m.lastVisit = prevVisit;
    marked.delete(id);
    const row = btn.closest(".qr");
    if (row) row.replaceWith(Object.assign(document.createElement("div"), { className: "anote", textContent: "Attendance removed." }));
  } catch (e) { btn.disabled = false; bubble("Could not undo: " + e.message, "bad"); }
}
