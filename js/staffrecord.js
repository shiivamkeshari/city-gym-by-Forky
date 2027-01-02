// Manager's "Staff record": every staff link and what was done with it, with CSV download.
import { registerScreen } from "./menu.js";
import { h } from "./ui.js";
import { db, collection, getDocs, query, where } from "./firebase.js";
import { rs, todayISO, toISO, fmtDate, fmtWhen } from "./util.js";

export function initStaffRecord() { registerScreen("staff-record", render); }

const read = async q => (await getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() }));
const byStaff = name => read(query(collection(db, name), where("temp", "==", true)));

async function render(c) {
  c.replaceChildren(h("p", { class: "stub" }, "Loading…"));
  let links, subs, marks;
  try {
    [links, subs, marks] = await Promise.all([read(collection(db, "access")), byStaff("subscriptions"), byStaff("attendance")]);
  } catch (e) { c.replaceChildren(h("p", { class: "err" }, "Could not load: " + e.message)); return; }

  const who = {};
  links.forEach(a => { who[a.id] = a.name || "Staff"; });
  const entry = (d, action, amount, due) => {
    const at = d.createdAt ? d.createdAt.toDate() : null;
    return {
      tok: d.tok, staff: who[d.tok] || d.tname || "Staff", member: d.memberName, action, amount, due,
      date: d.date || (at ? toISO(at) : ""), time: d.time || (at ? at.toTimeString().slice(0, 5) : "")
    };
  };
  const rows = [
    ...subs.map(s => entry(s, s.type === "new" ? "New member" : "Renewal", s.paid || 0, s.due || 0)),
    ...marks.map(a => entry(a, "Attendance (" + a.session + ")", 0, 0))
  ].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  links.sort((a, b) => b.endAt.toMillis() - a.endAt.toMillis());

  const total = list => rs(list.reduce((n, r) => n + r.amount, 0));
  const count = (list, word) => list.filter(r => r.action.startsWith(word)).length;

  const detail = (title, list) => {
    const back = h("button", { type: "button", class: "btn sec" }, "All staff");
    const save = h("button", { type: "button", class: "btn" }, "Download (CSV)");
    back.addEventListener("click", overview);
    save.addEventListener("click", () => download(list));
    c.replaceChildren(h("div", { class: "prow" }, back, save), h("h3", {}, title),
      h("p", { class: "hint" }, "Money collected: " + total(list)),
      ...(list.length ? list.slice(0, 300).map(r => h("div", { class: "item static" }, h("div", { class: "grow" },
        h("b", {}, r.member), h("small", {}, r.action + " · " + fmtDate(r.date) + " " + r.time + " · " + r.staff)),
        h("span", {}, r.amount ? rs(r.amount) : ""))) : [h("p", { class: "stub" }, "No work recorded yet.")]),
      list.length > 300 ? h("p", { class: "hint" }, "Showing the latest 300. Download to see all.") : "");
  };

  function overview() {
    const all = h("button", { type: "button", class: "btn big" }, "See and download all work");
    all.addEventListener("click", () => detail("All staff", rows));
    const cards = links.map(a => {
      const list = rows.filter(r => r.tok === a.id);
      const state = a.status !== "active" ? "Cancelled" : a.endAt.toMillis() <= Date.now() ? "Expired" : "Active";
      const b = h("button", { type: "button", class: "item" }, h("div", { class: "grow" },
        h("b", {}, who[a.id] + " · " + state),
        h("small", {}, fmtWhen(a.startAt.toDate()) + " to " + fmtWhen(a.endAt.toDate())),
        h("small", {}, "New " + count(list, "New") + " · Renewal " + count(list, "Renewal") + " · Attendance " + count(list, "Attendance") + " · " + total(list))));
      b.addEventListener("click", () => detail(who[a.id], list));
      return b;
    });
    c.replaceChildren(all, ...(cards.length ? cards : [h("p", { class: "stub" }, "No staff added yet.")]));
  }
  overview();
}

function download(list) {
  const cell = v => {
    let s = String(v ?? "");
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const table = [["Date", "Time", "Staff", "Work", "Member", "Paid", "Due"],
    ...list.map(r => [r.date, r.time, r.staff, r.action, r.member, r.amount, r.due])];
  const url = URL.createObjectURL(new Blob(["\ufeff" + table.map(r => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
  const a = h("a", {});
  a.href = url; a.download = "staff-record-" + todayISO() + ".csv";
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
