import { registerScreen, closeScreen } from "./menu.js";
import { batchSelect } from "./batch.js";
import { h, field } from "./ui.js";
import { photoPicker } from "./photo.js";
import { planBlock } from "./planblock.js";
import { loadAll, members, createMember } from "./store.js";
import { $, bubble, todayISO, title, norm, rs, fmtDate } from "./util.js";

export function initNew() { registerScreen("new", render); }

async function render(c) {
  c.replaceChildren(h("p", { class: "stub" }, "Loading…"));
  try { await loadAll(); } catch (e) { c.replaceChildren(h("p", { class: "err" }, "Could not load: " + e.message)); return; }

  const photo = photoPicker("");
  const name = h("input", { type: "text", autocomplete: "off", placeholder: "Full name" });
  const phone = h("input", { type: "tel", inputmode: "tel", placeholder: "Optional" });
  const join = h("input", { type: "date", value: todayISO() });
  const block = planBlock(() => join.value || todayISO());
  join.addEventListener("change", () => block.refresh());
  const batch = batchSelect("");
  const err = h("div", { class: "err" });
  const btn = h("button", { type: "button", class: "btn big" }, "Save member");
  let dupOk = false;

  btn.addEventListener("click", async () => {
    err.textContent = "";
    const nm = title(name.value.trim().replace(/\s+/g, " "));
    if (nm.length < 2) { err.textContent = "Enter the member's name."; return; }
    const ph = phone.value.trim();
    if (ph && !/^\+?[\d\s-]{6,}$/.test(ph)) { err.textContent = "Phone number looks wrong."; return; }
    if (!join.value) { err.textContent = "Choose the joining date."; return; }
    if (!batch.value) { err.textContent = "Choose Morning or Evening."; return; }
    const v = block.values();
    if (v.error) { err.textContent = v.error; return; }
    const dup = members().find(m => m.nameLower === norm(nm));
    if (dup && !dupOk) {
      dupOk = true;
      err.textContent = "Another member named " + nm + " already exists" + (dup.phone ? " (" + dup.phone + ")" : "") + ". Tap Save again to add anyway, or add a surname.";
      return;
    }
    btn.disabled = true; btn.textContent = "Saving…";
    try {
      const url = (await photo.resolve()) || "";
      const { m, res } = await createMember({ name: nm, phone: ph, photoUrl: url, joinDate: join.value, batch: batch.value, v });
      bubble("✓ " + m.name + " added · " + v.plan.name + " · expires " + fmtDate(v.expiry) + "\nPaid " + rs(v.paid) + (v.due > 0 ? " · ⚠ " + rs(v.due) + " due" : "") +
        (res === "pending" ? "\n(Saved on this device. It will sync when you are online.)" : ""), v.due > 0 ? "bad" : "");
      closeScreen(false);
    } catch (e) {
      err.textContent = e.message; btn.disabled = false; btn.textContent = "Save member";
    }
  });

  c.replaceChildren(photo.node, field("Name", name), field("Phone", phone), field("Session", batch), field("Joining date", join), block.node, err, btn);
}
