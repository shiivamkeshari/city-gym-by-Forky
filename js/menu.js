import { $ } from "./util.js";

// part = the build part that fills the screen in. menu:false = reached by a home button instead.
export const SCREENS = [
  { id: "new", title: "New member", part: 3, menu: false, names: ["new", "new member", "new admission"] },
  { id: "renewal", title: "Renewal", part: 3, menu: false, names: ["renewal", "renew", "renewals"] },
  { id: "attendance-sheet", title: "Attendance sheet", part: 5, menu: true, names: ["attendance sheet", "attendance"] },
  { id: "subscriptions", title: "Subscription sheet", part: 5, menu: true, names: ["subscription sheet", "subscription", "subscriptions"] },
  { id: "members", title: "Members", part: 3, menu: true, names: ["members", "member list", "profiles", "profile"] },
  { id: "expired", title: "Expired members", part: 5, menu: true, names: ["expired members", "expired"] },
  { id: "expiring", title: "Expiring soon", part: 5, menu: true, names: ["expiring soon", "expiring"] },
  { id: "dues", title: "Pending dues", part: 5, menu: true, names: ["pending dues", "dues", "due"] },
  { id: "collection", title: "Collection report", part: 5, menu: true, names: ["collection report", "collection", "collections"] },
  { id: "inactive", title: "Inactive members", part: 5, menu: true, names: ["inactive members", "inactive"] },
  { id: "plans", title: "Plans and prices", part: 3, menu: true, names: ["plans and prices", "plans", "plan", "prices"] },
  { id: "backup", title: "Backup and export", part: 5, menu: true, names: ["backup and export", "backup", "export"] },
  { id: "staff-record", title: "Staff record", part: 7, menu: true, names: ["staff record", "staff records", "staff report"] },
  { id: "access", title: "Staff", part: 7, menu: true, names: ["staff", "temporary access", "access", "temporary"] }
];

const registry = {}; // later parts call registerScreen(id, render(container))
export const registerScreen = (id, fn) => { registry[id] = fn; };

// Temporary staff may only reach New and Renewal.
const isStaff = () => document.body.dataset.role === "staff";
const STAFF_OK = ["new", "renewal"];

export function matchItem(text) {
  const k = text.trim().toLowerCase().replace(/\s+/g, " ");
  return SCREENS.find(s => s.names.includes(k) && (!isStaff() || STAFF_OK.includes(s.id))) || null;
}

/* ---- drawer ---- */
export function openMenu() { if (isStaff()) return; $("drawer").classList.add("open"); $("scrim").hidden = false; }
export function closeMenu() { $("drawer").classList.remove("open"); $("scrim").hidden = true; }

/* ---- screens ---- */
let screenOpen = false;
export function openScreen(id) {
  const s = SCREENS.find(x => x.id === id);
  if (!s || (isStaff() && !STAFF_OK.includes(id))) return;
  closeMenu();
  $("screenTitle").textContent = s.title;
  const body = $("screenBody");
  body.replaceChildren();
  if (registry[id]) registry[id](body);
  else {
    const p = document.createElement("p");
    p.className = "stub";
    p.textContent = "Coming in Part " + s.part + ".";
    body.appendChild(p);
  }
  $("chat").hidden = true;
  $("screen").hidden = false;
  if (!screenOpen) { screenOpen = true; history.pushState({ cg: 1 }, ""); }
}
export function closeScreen(fromPop) {
  if (!screenOpen) return;
  screenOpen = false;
  $("screen").hidden = true;
  $("chat").hidden = false;
  if (!fromPop && history.state && history.state.cg) history.back();
}

export function resetUI() { closeMenu(); closeScreen(false); }

export function initMenu() {
  const list = $("menuList");
  SCREENS.filter(s => s.menu).forEach(s => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = s.title;
    b.addEventListener("click", () => openScreen(s.id));
    li.appendChild(b);
    list.appendChild(li);
  });
  $("menuBtn").addEventListener("click", openMenu);
  $("scrim").addEventListener("click", closeMenu);
  $("backBtn").addEventListener("click", () => closeScreen(false));
  window.addEventListener("popstate", () => { if (screenOpen) closeScreen(true); });

  // Swipe right (from the left part of the screen) opens; swipe left closes.
  let x0 = 0, y0 = 0, tracking = false;
  document.addEventListener("touchstart", e => {
    if ($("app").hidden || e.touches.length !== 1) return;
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; tracking = true;
  }, { passive: true });
  document.addEventListener("touchend", e => {
    if (!tracking) return;
    tracking = false;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = Math.abs(t.clientY - y0);
    if (dy > 45) return;
    const open = $("drawer").classList.contains("open");
    if (!open && dx > 70 && x0 < window.innerWidth * 0.4 && $("screen").hidden) openMenu();
    else if (open && dx < -70) closeMenu();
  }, { passive: true });
}
