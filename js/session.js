import { $ } from "./util.js";

const KEY = "cg_session";
const FOUR_HOURS = 4 * 60 * 60 * 1000;
let mem = null; // fallback if the browser blocks localStorage

function read() {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { o = null; }
  if (!o) o = mem;
  const ok = o && (o.value === "morning" || o.value === "evening") && o.until > Date.now();
  return ok ? o : null;
}

export const current = () => { const o = read(); return o ? o.value : null; };
export const label = v => v.charAt(0).toUpperCase() + v.slice(1);

export function set(value) {
  mem = { value, until: Date.now() + FOUR_HOURS };
  try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* memory only */ }
  render();
}

export function render() {
  const o = read();
  if (!o) { $("sessionLabel").textContent = "Session: not set"; return; }
  const mins = Math.max(0, Math.ceil((o.until - Date.now()) / 60000));
  $("sessionLabel").textContent = "Session: " + label(o.value) + " · " + Math.floor(mins / 60) + "h " + (mins % 60) + "m left";
}

// Keeps the label fresh and calls onExpire when the 4 hours run out
// (also when the app is reopened from the background).
let timer = null;
export function watch(onExpire) {
  const tick = () => { render(); if (!current()) onExpire(); };
  if (timer) clearInterval(timer);
  timer = setInterval(tick, 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
}
