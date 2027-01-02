import { APP, configOk } from "./config.js";
import { $, bubble } from "./util.js";
import { init as initChat, start as startChat } from "./chat.js";
import { initMenu, resetUI } from "./menu.js";

$("credit").textContent = APP.credit;
document.title = APP.name;
$("loginTitle").textContent = APP.name;
$("appTitle").textContent = APP.name;
initMenu();
initChat();

function show(which) {
  ["setupError", "login", "staffGate", "app"].forEach(id => { $(id).hidden = id !== which; });
}

async function boot() {
  if (!configOk()) { show("setupError"); return; }
  const [{ onUser, login, logout, resetPassword, friendly }, { db, collection, getDocs, query, limit }, store, features, staff] =
    await Promise.all([import("./auth.js"), import("./firebase.js"), import("./store.js"), import("./features.js"), import("./staff.js")]);
  features.initFeatures();
  staff.initGate();

  const msg = (t, ok) => { $("loginMsg").textContent = t || ""; $("loginMsg").className = "msg" + (ok ? " ok" : ""); };

  $("loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    msg(""); $("loginBtn").disabled = true;
    try { await login($("email").value.trim(), $("password").value); }
    catch (err) { msg(friendly(err)); }
    finally { $("loginBtn").disabled = false; }
  });
  $("forgotBtn").addEventListener("click", async () => {
    const email = $("email").value.trim();
    if (!email) return msg("Type your email above first.");
    try { await resetPassword(email); msg("Reset link sent. Check your email.", true); }
    catch (err) { msg(friendly(err)); }
  });
  $("logoutBtn").addEventListener("click", () => logout());

  onUser(async user => {
    if (!user || user.isAnonymous) {
      // Temporary staff: link with #a=token, or a browser that already claimed one.
      const tok = (location.hash.match(/^#a=([A-Za-z0-9]{32})$/) || [])[1] || "";
      if (await staff.enter(user, tok, { show, startChat })) return;
      resetUI(); store.resetStore(); $("password").value = ""; show("login"); return;
    }
    show("app");
    $("feed").replaceChildren();
    startChat();
    try {
      await getDocs(query(collection(db, "plans"), limit(1)));
      bubble("Signed in, database connected ✓");
      store.loadAll().catch(() => {}); // members and plans, once per app open
    } catch (err) {
      bubble(err.code === "permission-denied"
        ? "Database refused access. The owner UID in your Firestore rules does not match this login. See SETUP.md, step B7."
        : "Database check failed: " + err.message, "bad");
    }
  });
}
boot();
