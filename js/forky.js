import { h } from "./ui.js";
import { FORKY as F } from "./forky-data.js";

const root = document.getElementById("page");
document.title = F.name;

const okUrl = u => { try { const x = new URL(u, location.href); return x.protocol === "https:" || x.protocol === "http:"; } catch (e) { return false; } };
const btn = (label, href, cls = "btn", ext = true) =>
  h("a", { class: cls, href, ...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {}) }, label);
const section = (title, ...kids) => h("section", { class: "fsec" }, h("h2", {}, title), ...kids);

const hero = h("div", { class: "hero" },
  F.logo ? h("img", { class: "flogo", src: F.logo, alt: F.name }) : h("div", { class: "flogo ph" }, F.name.charAt(0).toUpperCase()),
  h("h1", {}, F.name),
  F.tagline ? h("p", { class: "tag" }, F.tagline) : null);
root.append(hero);

const about = (F.about || "").split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
if (about.length) root.append(section("About", about.map(p => h("p", {}, p))));

const wa = (F.whatsapp || "").replace(/\D/g, "");
const contact = [];
if (wa) contact.push(btn("Message on WhatsApp", "https://wa.me/" + wa + (F.whatsappMessage ? "?text=" + encodeURIComponent(F.whatsappMessage) : "")));
if (F.email) contact.push(btn("Email " + F.email, "mailto:" + F.email, "btn sec", false));
if (contact.length) root.append(section("Contact", contact));

const socials = (F.socials || []).filter(s => s.label && okUrl(s.url));
if (socials.length) root.append(section("Find me online", socials.map(s => btn(s.label, s.url, "btn sec"))));

const projects = (F.projects || []).filter(p => p.name);
if (projects.length) root.append(section("Other projects", projects.map(p =>
  h("div", { class: "proj" }, h("b", {}, p.name), p.description ? h("p", {}, p.description) : null,
    p.url && okUrl(p.url) ? btn("Open", p.url, "btn sec", !p.url.startsWith("./")) : null))));

if (root.children.length === 1) root.append(h("p", { class: "stub", style: "text-align:center" }, "More details coming soon."));

document.getElementById("back").addEventListener("click", () => {
  let same = false;
  try { same = document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) { /* ignore */ }
  if (same) history.back(); else location.href = "./";
});
