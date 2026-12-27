import { cloudinary } from "./config.js";
import { h } from "./ui.js";

const MAX_BYTES = 15 * 1024;

async function toBitmap(file) {
  if (window.createImageBitmap) {
    try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { /* fall back */ }
  }
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), i = new Image();
    i.onload = () => { URL.revokeObjectURL(u); res(i); };
    i.onerror = () => rej(new Error("Could not read that image."));
    i.src = u;
  });
}

// Centre-crop to a square, shrink to about 200x200 JPEG under 15 KB.
export async function compress(file) {
  const bmp = await toBitmap(file);
  const w = bmp.width || bmp.naturalWidth, ht = bmp.height || bmp.naturalHeight;
  const side = Math.min(w, ht), sx = (w - side) / 2, sy = (ht - side) / 2;
  for (const size of [200, 176, 152, 128]) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    c.getContext("2d").drawImage(bmp, sx, sy, side, side, 0, 0, size, size);
    for (const q of [0.8, 0.7, 0.6, 0.5, 0.4, 0.3]) {
      const b = await new Promise(r => c.toBlob(r, "image/jpeg", q));
      if (b && b.size <= MAX_BYTES) return b;
    }
  }
  throw new Error("This photo can't be shrunk enough. Try another one.");
}

export async function upload(blob) {
  if (cloudinary.cloudName.startsWith("PASTE") || cloudinary.uploadPreset.startsWith("PASTE"))
    throw new Error("Photo upload is not set up. Fill in cloudinary in js/config.js (SETUP.md, step C).");
  const fd = new FormData();
  fd.append("file", blob, "photo.jpg");
  fd.append("upload_preset", cloudinary.uploadPreset);
  const r = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(cloudinary.cloudName) + "/image/upload", { method: "POST", body: fd });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.secure_url) throw new Error((j.error && j.error.message) || "Photo upload failed (" + r.status + ").");
  return j.secure_url;
}

// Photo picker widget. resolve() → url (new photo), "" (removed) or null (unchanged).
export function photoPicker(currentUrl = "") {
  let blob = null, removed = false, objUrl = "";
  const box = h("div", { class: "pbox" });
  const err = h("div", { class: "err" });
  const show = url => {
    box.replaceChildren(url ? h("img", { class: "thumb big", src: url, alt: "Photo preview" }) : h("div", { class: "thumb big ph" }, "No photo"));
  };
  show(currentUrl);
  async function pick(e) {
    const input = e.target, file = input.files && input.files[0];
    if (!file) return;
    err.textContent = "";
    try {
      blob = await compress(file); removed = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
      objUrl = URL.createObjectURL(blob);
      show(objUrl);
    } catch (ex) { err.textContent = ex.message; }
    input.value = "";
  }
  const cam = h("input", { type: "file", accept: "image/*", capture: "user", hidden: true, onchange: pick });
  const gal = h("input", { type: "file", accept: "image/*", hidden: true, onchange: pick });
  const node = h("div", { class: "photo" }, box,
    h("div", { class: "prow" },
      h("button", { type: "button", class: "btn sec", onclick: () => cam.click() }, "Camera"),
      h("button", { type: "button", class: "btn sec", onclick: () => gal.click() }, "Gallery"),
      h("button", { type: "button", class: "btn sec", onclick: () => { blob = null; removed = true; show(""); } }, "Remove")),
    err, cam, gal);
  return {
    node,
    async resolve() { if (blob) return upload(blob); if (removed) return ""; return null; }
  };
}
