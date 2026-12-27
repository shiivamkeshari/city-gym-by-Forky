import { registerScreen } from "./menu.js";
import { h, field } from "./ui.js";
import { db, doc, setDoc, updateDoc } from "./firebase.js";
import { loadAll, state, plans, safe } from "./store.js";
import { rs } from "./util.js";

export function initPlans() { registerScreen("plans", render); }

async function render(c) {
  c.replaceChildren(h("p", { class: "stub" }, "Loading…"));
  try { await loadAll(); } catch (e) { c.replaceChildren(h("p", { class: "err" }, "Could not load plans: " + e.message)); return; }
  draw(c);
}

function readPlan(nameEl, daysEl, priceEl) {
  const name = nameEl.value.trim(), days = parseInt(daysEl.value, 10), price = parseFloat(priceEl.value);
  if (!name) return { error: "Enter a plan name." };
  if (!(days >= 1)) return { error: "Days must be 1 or more." };
  if (!isFinite(price) || price < 0) return { error: "Enter the price." };
  return { name, days, price };
}

function draw(c) {
  const err = h("div", { class: "err" });
  const list = h("div", { class: "list" });

  const nName = h("input", { type: "text", placeholder: "e.g. 6 Months" });
  const nDays = h("input", { type: "number", inputmode: "numeric", min: "1", placeholder: "180" });
  const nPrice = h("input", { type: "number", inputmode: "decimal", min: "0", placeholder: "2800" });
  const addBtn = h("button", { type: "button", class: "btn" }, "Add plan");
  addBtn.addEventListener("click", async () => {
    const v = readPlan(nName, nDays, nPrice);
    if (v.error) { err.textContent = v.error; return; }
    err.textContent = ""; addBtn.disabled = true;
    try {
      const sort = Math.max(0, ...state.plans.map(p => p.sort || 0)) + 1;
      const ref = doc(db, "plans", "p" + Date.now().toString(36));
      const data = { ...v, active: true, sort };
      await safe(setDoc(ref, data));
      state.plans.push({ id: ref.id, ...data });
      draw(c);
    } catch (e) { err.textContent = "Could not save: " + e.message; addBtn.disabled = false; }
  });

  function rowView(p) {
    const row = h("div", { class: "item plan" + (p.active === false ? " off" : "") });
    const info = h("div", { class: "grow" }, h("b", {}, p.name), h("small", {}, p.days + " days · " + rs(p.price) + (p.active === false ? " · hidden" : "")));
    const edit = h("button", { type: "button", class: "btn sec" }, "Edit");
    const tog = h("button", { type: "button", class: "btn sec" }, p.active === false ? "Show" : "Hide");
    edit.addEventListener("click", () => row.replaceWith(editView(p)));
    tog.addEventListener("click", async () => {
      tog.disabled = true;
      try { await safe(updateDoc(doc(db, "plans", p.id), { active: p.active === false })); p.active = p.active === false; draw(c); }
      catch (e) { err.textContent = "Could not save: " + e.message; tog.disabled = false; }
    });
    row.append(info, edit, tog);
    return row;
  }
  function editView(p) {
    const n = h("input", { type: "text", value: p.name }), d = h("input", { type: "number", inputmode: "numeric", value: p.days }), pr = h("input", { type: "number", inputmode: "decimal", value: p.price });
    const msg = h("div", { class: "err" });
    const save = h("button", { type: "button", class: "btn" }, "Save");
    const cancel = h("button", { type: "button", class: "btn sec" }, "Cancel");
    const box = h("div", { class: "item col" }, field("Name", n), h("div", { class: "row2" }, field("Days", d), field("Price (₹)", pr)), msg, h("div", { class: "prow" }, save, cancel));
    cancel.addEventListener("click", () => box.replaceWith(rowView(p)));
    save.addEventListener("click", async () => {
      const v = readPlan(n, d, pr);
      if (v.error) { msg.textContent = v.error; return; }
      save.disabled = true;
      try { await safe(updateDoc(doc(db, "plans", p.id), v)); Object.assign(p, v); draw(c); }
      catch (e) { msg.textContent = "Could not save: " + e.message; save.disabled = false; }
    });
    return box;
  }

  plans(false).forEach(p => list.append(rowView(p)));
  c.replaceChildren(
    h("p", { class: "hint" }, "Changing a plan does not change members who already bought it. You can still change the price for any single member when you add or renew them."),
    list,
    h("div", { class: "card2" }, h("b", {}, "Add a plan"), field("Name", nName), h("div", { class: "row2" }, field("Days", nDays), field("Price (₹)", nPrice)), err, addBtn)
  );
}
