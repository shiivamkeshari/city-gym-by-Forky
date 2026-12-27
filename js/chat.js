import { $, bubble } from "./util.js";
import * as session from "./session.js";
import { matchItem, openScreen, openMenu } from "./menu.js";

let asking = null;

function choose(value) {
  if (asking) { const r = asking.querySelector(".qr"); if (r) r.remove(); asking = null; }
  session.set(value);
  bubble("Session: " + session.label(value) + ". Valid for the next 4 hours.");
}

function ask(prefix) {
  if (asking && asking.isConnected) return;
  asking = bubble((prefix ? prefix + " " : "") + "Morning or Evening?", "", [
    ["Morning", () => choose("morning")],
    ["Evening", () => choose("evening")]
  ]);
}

function help() {
  bubble("Type a member name to mark attendance. Several names can be sent together, separated by commas.\n" +
    "morning / evening: switch session\n" +
    "new, renewal: open those screens\n" +
    "menu: open the menu\n" +
    "Or type any menu item, like dues, expired or plans.");
}

export function handle(raw) {
  const t = raw.trim();
  if (!t) return;
  bubble(t, "me");
  const k = t.toLowerCase().replace(/\s+/g, " ");
  if (k === "morning" || k === "evening") return choose(k);
  if (k === "menu") return openMenu();
  if (k === "help" || k === "?") return help();
  const item = matchItem(k);
  if (item) return openScreen(item.id);
  // Anything else is treated as a member name.
  if (!session.current()) { if (asking) asking.remove(); asking = null; return ask("Choose a session first, then send the name again."); }
  import("./attendance.js").then(a => a.markAttendance(t));
}

export function init() {
  $("composer").addEventListener("submit", e => {
    e.preventDefault();
    const i = $("msg"); const v = i.value; i.value = "";
    handle(v); i.focus();
  });
  $("btnNew").addEventListener("click", () => openScreen("new"));
  $("btnRenewal").addEventListener("click", () => openScreen("renewal"));
  session.watch(() => ask("Your 4-hour session ended."));
}

export function start() {
  session.render();
  if (!session.current()) ask();
  else bubble("Session: " + session.label(session.current()) + ". Send a member name to mark attendance.");
}
