import { registerScreen } from "./menu.js";
import { h, field } from "./ui.js";
import { db, collection, doc, getDocs, updateDoc, query, orderBy, limit, writeBatch, serverTimestamp, Timestamp } from "./firebase.js";
import { safe } from "./store.js";
import { sha256hex, randomId, fmtWhen } from "./util.js";
import { APP } from "./config.js";

let lastPw = "", lastTok = ""; // the password is kept in memory only, so it can be shared right after Create
const pad = n => String(n).padStart(2, "0");
const local = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
const linkFor = tok => new URL("./", location.href).href.split("#")[0] + "#a=" + tok;

export function initAccess() { registerScreen("access", render); }

async function render(c) {
  c.replaceChildren(h("p", { class: "stub" }, "Loading…"));
  let cur = null;
  try {
    const s = await getDocs(query(collection(db, "access"), orderBy("createdAt", "desc"), limit(1)));
    if (s.docs.length) cur = { id: s.docs[0].id, ...s.docs[0].data() };
  } catch (e) { c.replaceChildren(h("p", { class: "err" }, "Could not load: " + e.message)); return; }
  c.replaceChildren(...(cur ? [statusCard(c, cur)] : []), form(c, cur));
}

function statusCard(c, a) {
  const now = Date.now(), s = a.startAt.toDate(), e = a.endAt.toDate();
  const live = a.status === "active" && now < e.getTime();
  const state = a.status === "cancelled" ? "Cancelled" : now >= e.getTime() ? "Expired" : now < s.getTime() ? "Starts " + fmtWhen(s) : "Active until " + fmtWhen(e);
  const card = h("div", { class: "card2" }, h("b", {}, a.name || "Temporary"),
    h("p", { class: "hint" }, state + " · " + (a.claimedAt ? "Opened on a device" : "Not opened yet")),
    h("p", { class: "hint" }, fmtWhen(s) + " to " + fmtWhen(e)));
  if (!live) return card;

  const link = linkFor(a.id), pw = lastTok === a.id ? lastPw : "";
  const inc = h("input", { type: "checkbox" });
  const text = () => APP.name + ": temporary access" + (a.name ? " for " + a.name : "") + "\nOpen: " + link +
    "\nValid: " + fmtWhen(s) + " to " + fmtWhen(e) + (inc.checked && pw ? "\nPassword: " + pw : "");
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
  card.append(pw ? h("label", { class: "chk" }, inc, " Include password") : "", h("div", { class: "prow" }, share, copy, cancel));
  return card;
}

function form(c, cur) {
  const now = new Date(), later = new Date(now.getTime() + 12 * 3600 * 1000);
  const name = h("input", { type: "text", placeholder: "Optional", autocomplete: "off" });
  const pw = h("input", { type: "text", placeholder: "At least 4 characters", autocomplete: "off" });
  const st = h("input", { type: "datetime-local", value: local(now) });
  const en = h("input", { type: "datetime-local", value: local(later) });
  const err = h("div", { class: "err" });
  const btn = h("button", { type: "button", class: "btn big" }, "Create");
  btn.addEventListener("click", async () => {
    err.textContent = "";
    const s = new Date(st.value), e = new Date(en.value), pass = pw.value;
    if (pass.length < 4) { err.textContent = "Password must be at least 4 characters."; return; }
    if (isNaN(s) || isNaN(e)) { err.textContent = "Choose the start and end time."; return; }
    if (e <= s || e <= new Date()) { err.textContent = "End time must be in the future and after the start."; return; }
    btn.disabled = true; btn.textContent = "Creating…";
    try {
      const tok = randomId(32), salt = randomId(16), hash = await sha256hex(salt + ":" + pass);
      const b = writeBatch(db);
      if (cur && cur.status === "active") b.update(doc(db, "access", cur.id), { status: "replaced" });
      b.set(doc(db, "access", tok), { name: name.value.trim(), startAt: Timestamp.fromDate(s), endAt: Timestamp.fromDate(e), salt, status: "active", createdAt: serverTimestamp() });
      b.set(doc(db, "accessPriv", tok), { hash });
      await safe(b.commit());
      lastPw = pass; lastTok = tok;
      render(c);
    } catch (x) { err.textContent = "Could not create: " + x.message; btn.disabled = false; btn.textContent = "Create"; }
  });
  return h("div", {}, h("h3", {}, cur ? "Create new access (replaces the current link)" : "Create access"),
    field("Name", name), field("Password", pw), h("div", { class: "row2" }, field("Starts", st), field("Ends", en)), err, btn);
}
