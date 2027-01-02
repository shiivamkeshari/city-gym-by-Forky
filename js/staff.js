import { $, sha256hex, fmtWhen } from "./util.js";
import { auth, db, doc, getDoc, setDoc, writeBatch, serverTimestamp } from "./firebase.js";
import { signInAnon, friendly } from "./auth.js";
import { setStaff, clearStaff, resetStore, loadAll } from "./store.js";
import { resetUI } from "./menu.js";

const IN_APP = /FBAN|FBAV|Instagram|WhatsApp|Line\/|Snapchat|MicroMessenger|; wv\)|GSA\//i;
let ui = null, gateTok = "", accTok = "", endMs = 0, timer = null, ticks = 0;

const withTimeout = (p, ms = 12000) => Promise.race([p,
  new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error("timeout"), { code: "timeout" })), ms))]);
const isLive = a => a.status === "active" && Date.now() >= a.startAt.toMillis() && Date.now() < a.endAt.toMillis();

// Called for signed-out and anonymous users. Returns true if it took over the screen.
export async function enter(user, tok, hooks) {
  ui = hooks;
  if (user) {
    try {
      const s = await getDoc(doc(db, "staff", user.uid));
      if (s.exists()) {
        const st = s.data().tok, a = await getDoc(doc(db, "access", st));
        if (a.exists() && isLive(a.data())) { begin(st, a.data()); return true; }
        if (!tok || tok === st) { accTok = st; gate(st, "Temporary access has ended.", true); return true; }
      }
    } catch (e) { /* not staff */ }
  }
  if (tok) { gate(tok); return true; }
  return false;
}

function gate(tok, message, ended) {
  if (gateTok === tok && !ended && !$("staffGate").hidden) return;
  gateTok = tok;
  ui.show("staffGate");
  $("gatePw").value = ""; $("gateMsg").textContent = message || "";
  const inApp = IN_APP.test(navigator.userAgent || "");
  $("inAppWarn").hidden = ended || !inApp;
  $("gateForm").hidden = !!ended || inApp;
}

function begin(tok, a) {
  accTok = tok; endMs = a.endAt.toMillis(); ticks = 0;
  setStaff(tok, a.name || "");
  document.body.dataset.role = "staff";
  $("accessLabel").textContent = "Temporary" + (a.name ? " · " + a.name : "") + " · until " + fmtWhen(new Date(endMs));
  $("accessLabel").hidden = false;
  ui.show("app");
  $("feed").replaceChildren();
  ui.startChat();
  loadAll().catch(() => {});
  clearInterval(timer);
  timer = setInterval(tick, 30000);
}

async function tick() {
  if (Date.now() >= endMs) return end("Temporary access has ended.");
  if (++ticks % 2) return;
  try {
    const a = await getDoc(doc(db, "access", accTok));
    if (!a.exists() || a.data().status !== "active") end("Temporary access was cancelled.");
  } catch (e) { /* offline: rules still protect the data */ }
}

function end(message) {
  clearInterval(timer);
  clearStaff(); resetStore(); resetUI();
  document.body.removeAttribute("data-role");
  $("accessLabel").hidden = true;
  gate(accTok, message, true);
}

async function submit() {
  const msg = t => { $("gateMsg").textContent = t || ""; };
  const pw = $("gatePw").value, tok = gateTok;
  if (pw.length < 4) return msg("Enter the password.");
  $("gateBtn").disabled = true; msg("");
  try {
    const user = auth.currentUser || (await withTimeout(signInAnon())).user;
    const snap = await withTimeout(getDoc(doc(db, "access", tok)));
    if (!snap.exists()) return msg("This link is not valid.");
    const a = snap.data(), now = Date.now();
    if (a.status !== "active") return msg("This link is no longer valid.");
    if (now >= a.endAt.toMillis()) return msg("This access has expired.");
    if (now < a.startAt.toMillis()) return msg("Access starts " + fmtWhen(a.startAt.toDate()) + ".");
    if (a.claimedAt) return msg("This link is already in use on another device.");
    const h = await sha256hex(a.salt + ":" + pw);
    let used = 0;
    for (let n = 1; n <= 10 && !used; n++) {
      try { await withTimeout(setDoc(doc(db, "tries", tok + "_" + n), { h, uid: user.uid, at: serverTimestamp() })); used = n; }
      catch (e) { if (e.code !== "permission-denied") throw e; }
    }
    if (!used) return msg("Too many tries. Ask the owner for a new link.");
    const b = writeBatch(db);
    b.set(doc(db, "claims", tok), { uid: user.uid, n: used, at: serverTimestamp() });
    b.set(doc(db, "staff", user.uid), { tok, at: serverTimestamp() });
    b.update(doc(db, "access", tok), { claimedAt: serverTimestamp() });
    try { await withTimeout(b.commit()); }
    catch (e) { if (e.code === "permission-denied") return msg("Wrong password. " + (10 - used) + " tries left."); throw e; }
    const fresh = await getDoc(doc(db, "access", tok));
    begin(tok, fresh.data());
  } catch (e) { msg(friendly(e)); }
  finally { $("gateBtn").disabled = false; }
}

export function initGate() {
  $("gateForm").addEventListener("submit", e => { e.preventDefault(); submit(); });
  $("gateGo").addEventListener("click", () => { $("inAppWarn").hidden = true; $("gateForm").hidden = false; });
}
