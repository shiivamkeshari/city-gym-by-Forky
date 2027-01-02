import { registerScreen } from "./menu.js";
import { h, field } from "./ui.js";
import { db, collection, doc, getDocs, updateDoc, query, where, writeBatch, serverTimestamp, Timestamp } from "./firebase.js";
import { safe } from "./store.js";
import { sha256hex, randomId, fmtWhen } from "./util.js";
import { APP } from "./config.js";

// The password is remembered on the manager's own device, so it is always added to the message.
const PW_KEY = "cg_staff_pw";
const allPw = () => {
  try {
    const s = JSON.parse(localStorage.getItem(PW_KEY)) || {};
    return s.tok ? { [s.tok]: s.pw } : s; // also reads the older one-link format
  } catch (e) { return {}; }
};
const savePw = (tok, pw) => { try { localStorage.setItem(PW_KEY, JSON.stringify({ ...allPw(), [tok]: pw })); } catch (e) { /* storage blocked */ } };
const readPw = tok => allPw()[tok] || "";
const linkFor = tok => new URL("./", location.href).href.split("#")[0] + "#a=" + tok;

export function initAccess() { registerScreen("access", render); }

async function render(c) {
  c.replaceChildren(h("p", { class: "stub" }, "Loading…"));
  let live = [];
  try {
    const s = await getDocs(query(collection(db, "access"), where("status", "==", "active")));
    live = s.docs.map(d => ({ id: d.id, ...d.data() }))
      .filter(a => a.endAt.toMillis() > Date.now())
      .sort((a, b) => a.endAt.toMillis() - b.endAt.toMillis());
  } catch (e) { c.replaceChildren(h("p", { class: "err" }, "Could not load: " + e.message)); return; }
  c.replaceChildren(form(c), ...live.map(a => statusCard(c, a)));
}

function statusCard(c, a) {
  const now = Date.now(), s = a.startAt.toDate(), e = a.endAt.toDate();
  const live = a.status === "active" && now < e.getTime();
  const state = a.status === "cancelled" ? "Cancelled" : now >= e.getTime() ? "Expired" : now < s.getTime() ? "Starts " + fmtWhen(s) : "Active until " + fmtWhen(e);
  const card = h("div", { class: "card2" }, h("b", {}, a.name || "Staff"),
    h("p", { class: "hint" }, state + " · " + (a.claimedAt ? "Opened on a device" : "Not opened yet")),
    h("p", { class: "hint" }, fmtWhen(s) + " to " + fmtWhen(e)));
  if (!live) return card;

  const link = linkFor(a.id), pw = readPw(a.id);
  const text = () => APP.name + "\nOpen: " + link + (pw ? "\nPassword: " + pw : "") + "\nValid until: " + fmtWhen(e);
  const share = h("button", { type: "button", class: "btn" }, "Share on WhatsApp");
  const copy = h("button", { type: "button", class: "btn sec" }, "Copy link");
  const cancel = h("button", { type: "button", class: "btn sec" }, "Cancel now");
  share.addEventListener("click", () => window.open("https://wa.me/?text=" + encodeURIComponent(text()), "_blank", "noopener"));
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(link); }
    catch (x) { const t = h("textarea", { value: link }); document.body.append(t); t.select(); try { document.execCommand("copy"); } catch (y) { /* ignore */ } t.remove(); }
    copy.textContent = "Copied ✓"; setTimeout(() => { copy.textContent = "Copy link"; }, 2000);
  });
  cancel.addEventListener("click", async () => {
    cancel.disabled = true;
    try { await safe(updateDoc(doc(db, "access", a.id), { status: "cancelled" })); render(c); }
    catch (x) { cancel.disabled = false; card.append(h("div", { class: "err" }, "Could not cancel: " + x.message)); }
  });
  card.append(pw ? "" : h("p", { class: "err" }, "Password is not saved on this device. Create a new one to share it."), h("div", { class: "prow" }, share, copy, cancel));
  return card;
}

function form(c) {
  const name = h("input", { type: "text", placeholder: "Optional", autocomplete: "off" });
  const pw = h("input", { type: "text", placeholder: "At least 4 characters", autocomplete: "off" });
  const days = h("input", { type: "number", inputmode: "numeric", min: "1", max: "365", step: "1", value: "1" });
  const err = h("div", { class: "err" });
  const btn = h("button", { type: "button", class: "btn big" }, "Create");
  btn.addEventListener("click", async () => {
    err.textContent = "";
    const n = Number(days.value), pass = pw.value;
    if (pass.length < 4) { err.textContent = "Password must be at least 4 characters."; return; }
    if (!Number.isInteger(n) || n < 1 || n > 365) { err.textContent = "Enter the number of days (1 to 365)."; return; }
    // Start 5 minutes early, so a slightly wrong phone clock does not block the staff.
    const s = new Date(Date.now() - 5 * 60 * 1000), e = new Date(Date.now() + n * 864e5);
    btn.disabled = true; btn.textContent = "Creating…";
    try {
      const tok = randomId(32), salt = randomId(16), hash = await sha256hex(salt + ":" + pass);
      const b = writeBatch(db);
      b.set(doc(db, "access", tok), { name: name.value.trim(), startAt: Timestamp.fromDate(s), endAt: Timestamp.fromDate(e), salt, status: "active", createdAt: serverTimestamp() });
      b.set(doc(db, "accessPriv", tok), { hash });
      await safe(b.commit());
      savePw(tok, pass);
      render(c);
    } catch (x) { err.textContent = "Could not create: " + x.message; btn.disabled = false; btn.textContent = "Create"; }
  });
  return h("div", {}, h("h3", {}, "New staff link"),
    field("Name", name), field("Password", pw), field("Number of days", days), err, btn);
}
