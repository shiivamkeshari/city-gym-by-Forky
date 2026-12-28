import { h } from "./ui.js";
import { FORKY as F } from "./forky-data.js";

const root = document.getElementById("page");
document.title = F.name;

const okUrl = u => { try { const x = new URL(u, location.href); return x.protocol === "https:" || x.protocol === "http:"; } catch (e) { return false; } };
const btn = (label, href, cls = "btn", ext = true) =>
  h("a", { class: cls, href, ...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {}) }, label);
const paras = v => (Array.isArray(v) ? v : String(v || "").split(/\n\s*\n/)).map(s => s.trim()).filter(Boolean);
const section = (title, ...kids) => h("section", { class: "fsec" }, h("h2", {}, title), ...kids);
const initial = (s, big) => h("div", { class: "flogo ph" + (big ? "" : " small") }, (s || "?").trim().charAt(0).toUpperCase());

// Hero
root.append(h("div", { class: "hero" },
  F.logo ? h("img", { class: "flogo", src: F.logo, alt: F.name }) : initial(F.name, true),
  h("h1", {}, F.name),
  F.tagline ? h("p", { class: "tag" }, F.tagline) : null));

// About us
const about = paras(F.about);
if (about.length) root.append(section("About us", about.map(p => h("p", {}, p))));

// What we build
const services = (F.services || []).filter(x => x.title);
if (services.length) root.append(section(F.servicesTitle || "What we build", services.map(x =>
  h("div", { class: "proj" }, h("b", {}, x.title), x.text ? h("p", {}, x.text) : null))));

// How we work
const steps = (F.steps || []).filter(x => x.title);
if (steps.length) root.append(section(F.stepsTitle || "How we work", h("ol", { class: "steps" }, steps.map(x =>
  h("li", {}, h("b", {}, x.title), x.text ? h("span", {}, x.text) : null)))));

// Our work
const projects = (F.projects || []).filter(p => p.name);
if (projects.length) root.append(section(F.projectsTitle || "Our work", projects.map(p =>
  h("div", { class: "proj" }, h("b", {}, p.name), p.description ? h("p", {}, p.description) : null,
    p.url && okUrl(p.url) ? btn("Open", p.url, "btn sec", !p.url.startsWith("./")) : null))));

// Meet our founder
const fd = F.founder;
if (fd && fd.name) {
  root.append(section(fd.title || "Meet our founder",
    h("div", { class: "founder" },
      fd.photo ? h("img", { class: "flogo", src: fd.photo, alt: fd.name }) : initial(fd.name, true),
      h("h3", {}, fd.name), fd.role ? h("p", { class: "tag" }, fd.role) : null),
    paras(fd.bio).map(p => h("p", {}, p))));
}

// Contact
const wa = (F.whatsapp || "").replace(/\D/g, "");
const links = [];
if (wa) links.push(btn("Message on WhatsApp", "https://wa.me/" + wa + (F.whatsappMessage ? "?text=" + encodeURIComponent(F.whatsappMessage) : "")));
if (F.email) {
  const subj = encodeURIComponent(F.emailSubject || ""), body = encodeURIComponent(F.emailBody || "");
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const href = mobile
    ? "mailto:" + F.email + "?subject=" + subj + "&body=" + body
    : "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(F.email) + "&su=" + subj + "&body=" + body;
  links.push(btn("Email", href, "btn sec", !mobile));
}
(F.socials || []).filter(s => s.label && okUrl(s.url)).forEach(s => links.push(btn(s.label, s.url, "btn sec")));
if (links.length) root.append(section(F.contactTitle || "Get in touch", F.contactText ? h("p", {}, F.contactText) : null, links));

if (root.children.length === 1) root.append(h("p", { class: "stub", style: "text-align:center" }, "More details coming soon."));

document.getElementById("back").addEventListener("click", () => {
  let same = false;
  try { same = document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) { /* ignore */ }
  if (same) history.back(); else location.href = "./";
});
