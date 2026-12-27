import { h } from "./ui.js";
import * as session from "./session.js";

export const batchName = b => (b ? session.label(b) : "Not set");

// Member's session, used in New member and Edit details.
export function batchSelect(value = "") {
  const s = h("select", {}, h("option", { value: "" }, "Choose…"), h("option", { value: "morning" }, "Morning"), h("option", { value: "evening" }, "Evening"));
  s.value = value;
  return s;
}
// List filter. Starts on the session that is running now.
export function sessionFilter(onchange) {
  const s = h("select", { "aria-label": "Session filter" }, h("option", { value: "morning" }, "Morning members"), h("option", { value: "evening" }, "Evening members"), h("option", { value: "all" }, "Both sessions"));
  s.value = session.current() || "all";
  s.addEventListener("change", onchange);
  return s;
}
