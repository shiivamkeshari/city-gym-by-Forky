import { h, field } from "./ui.js";
import { plans } from "./store.js";
import { addDays, diffDays, rs } from "./util.js";

// Plan, price, amount paid, dues and expiry fields shared by New member and Renewal.
// getStart() returns the subscription start date (ISO). values() → {plan, price, paid, due, start, expiry, days} or {error}.
export function planBlock(getStart) {
  const list = plans(true);
  if (!list.length) {
    return {
      node: h("p", { class: "err" }, "No plans yet. Add one in the menu under Plans and prices."),
      values: () => ({ error: "Add a plan first (menu: Plans and prices)." }),
      refresh() {}
    };
  }
  let expTouched = false, paidTouched = false;
  const sel = h("select", {}, list.map(p => h("option", { value: p.id }, p.name + " · " + p.days + " days · " + rs(p.price))));
  const price = h("input", { type: "number", inputmode: "decimal", min: "0", step: "any" });
  const paid = h("input", { type: "number", inputmode: "decimal", min: "0", step: "any" });
  const exp = h("input", { type: "date" });
  const dueEl = h("div", { class: "dueinfo" });
  const plan = () => list.find(p => p.id === sel.value) || list[0];
  const calcExp = () => { if (!expTouched) exp.value = addDays(getStart(), plan().days - 1); };
  const calcDue = () => {
    const p = parseFloat(price.value), a = parseFloat(paid.value);
    dueEl.textContent = isFinite(p) && isFinite(a) ? (p - a > 0 ? "Dues: " + rs(p - a) : p - a < 0 ? "Paid is more than the price" : "Fully paid") : "";
  };
  sel.addEventListener("change", () => { price.value = plan().price; paid.value = price.value; paidTouched = false; expTouched = false; calcExp(); calcDue(); });
  price.addEventListener("input", () => { if (!paidTouched) paid.value = price.value; calcDue(); });
  paid.addEventListener("input", () => { paidTouched = true; calcDue(); });
  exp.addEventListener("input", () => { expTouched = true; });
  sel.dispatchEvent(new Event("change"));

  const node = h("div", {},
    field("Plan", sel),
    h("div", { class: "row2" }, field("Price (₹)", price), field("Amount paid (₹)", paid)),
    dueEl,
    field("Expiry date (last valid day)", exp));
  return {
    node,
    refresh() { calcExp(); },
    values() {
      const p = plan(), pr = parseFloat(price.value), pd = parseFloat(paid.value), start = getStart();
      if (!isFinite(pr) || pr < 0) return { error: "Enter the price." };
      if (!isFinite(pd) || pd < 0) return { error: "Enter the amount paid (0 if nothing)." };
      if (pd > pr) return { error: "Amount paid is more than the price." };
      if (!exp.value) return { error: "Choose the expiry date." };
      if (exp.value < start) return { error: "Expiry date is before the start date." };
      return { plan: p, price: pr, paid: pd, due: pr - pd, start, expiry: exp.value, days: diffDays(exp.value, start) + 1 };
    }
  };
}
