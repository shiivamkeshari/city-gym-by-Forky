import { registerScreen } from "./menu.js";
import { h, field } from "./ui.js";
import { db, collection, getDocs, query, where } from "./firebase.js";
import { todayISO, toISO } from "./util.js";
import { statusOf } from "./store.js";

const COLS = {
  members: ["id", "name", "phone", "batch", "joinDate", "planName", "startDate", "expiryDate", "dueTotal", "lastVisit", "status", "photoUrl"],
  subscriptions: ["id", "memberId", "memberName", "type", "planName", "days", "price", "paid", "due", "startDate", "expiryDate", "createdAt"],
  payments: ["id", "memberId", "memberName", "date", "amount", "kind", "subscriptionId", "createdAt"],
  attendance: ["id", "date", "session", "time", "memberId", "memberName"]
};

function cell(v) {
  if (v == null) return "";
  if (typeof v === "object" && typeof v.toDate === "function") v = v.toDate().toISOString();
  let s = String(v);
  // Stop spreadsheet formulas: a text cell that starts with = + - @ gets a leading apostrophe (phone numbers are left alone).
  if (/^[=+\-@]/.test(s) && !/^\+?[\d\s-]+$/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function toCSV(cols, rows) {
  return "\ufeff" + [cols.join(","), ...rows.map(r => cols.map(c => cell(r[c])).join(","))].join("\r\n");
}
function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = h("a", { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

async function fetchRows(name, range) {
  const ref = collection(db, name);
  const snap = await getDocs(range && range.a ? query(ref, where("date", ">=", range.a), where("date", "<=", range.b)) : ref);
  return snap.docs.map(d => {
    const r = { id: d.id, ...d.data() };
    if (name === "members") r.status = statusOf(r).text;
    return r;
  });
}
async function exportOne(name, range) {
  const rows = await fetchRows(name, range);
  download("citygym-" + name + "-" + todayISO() + ".csv", toCSV(COLS[name], rows));
  return rows.length;
}

const LAST = "cg_lastBackup";
const getLast = () => { try { return localStorage.getItem(LAST) || ""; } catch (e) { return ""; } };
const setLast = () => { try { localStorage.setItem(LAST, todayISO()); } catch (e) { /* ignore */ } };

function render(c) {
  const msg = h("div", { class: "hint" });
  const last = h("p", { class: "hint" });
  const showLast = () => { last.textContent = getLast() ? "Last full backup: " + getLast() + ". Back up at least once a week." : "No full backup yet. Back up at least once a week."; };
  showLast();

  const from = h("input", { type: "date", value: todayISO().slice(0, 8) + "01" });
  const to = h("input", { type: "date", value: todayISO() });
  const all = h("input", { type: "checkbox" });
  const range = () => (all.checked ? null : { a: from.value, b: to.value });

  const run = async (btn, label, fn) => {
    btn.disabled = true; msg.className = "hint"; msg.textContent = "Preparing " + label + "…";
    try { await fn(); } catch (e) { msg.className = "err"; msg.textContent = "Could not export: " + e.message; }
    btn.disabled = false;
  };
  const btnFor = (name, label) => {
    const b = h("button", { type: "button", class: "btn sec" }, label);
    b.addEventListener("click", () => run(b, label, async () => { const n = await exportOne(name, name === "attendance" ? range() : null); msg.textContent = "Downloaded " + n + " " + name + " rows."; }));
    return b;
  };
  const allBtn = h("button", { type: "button", class: "btn big" }, "Download everything (4 files)");
  allBtn.addEventListener("click", () => run(allBtn, "backup", async () => {
    const counts = [];
    for (const n of Object.keys(COLS)) counts.push(n + " " + await exportOne(n, null));
    setLast(); showLast(); msg.textContent = "Backup downloaded: " + counts.join(", ") + ".";
  }));

  c.replaceChildren(
    h("p", { class: "hint" }, "CSV files open in Excel or Google Sheets. Keep copies somewhere safe, for example Google Drive or WhatsApp to yourself."),
    last, allBtn,
    h("h3", {}, "Single files"),
    h("div", { class: "prow" }, btnFor("members", "Members"), btnFor("subscriptions", "Subscriptions"), btnFor("payments", "Payments")),
    h("h3", {}, "Attendance"),
    h("div", { class: "row2" }, field("From", from), field("To", to)),
    h("label", { class: "chk" }, all, " All dates"),
    h("div", { class: "prow" }, btnFor("attendance", "Attendance")),
    msg,
    h("p", { class: "hint" }, "Each export reads every record once. The free Firebase plan allows about 50,000 reads a day, so avoid downloading everything many times in one day. A full backup of a few hundred members is far below that.")
  );
}

export function initExport() { registerScreen("backup", render); }
