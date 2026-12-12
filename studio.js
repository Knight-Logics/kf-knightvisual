import {
  el,
  html,
  icon,
  state,
  examples,
  photos,
  notify,
  api,
  requireMember,
  showDialog,
  closeDialog,
  go,
  sample,
} from "./app.js";
import { draw, png, loadImage, readPhoto, download, formats, buildKit } from "./graphics.js";

export let draft;
let images = {},
  activeTab = "photos",
  cropSide = "after",
  channel = "Instagram",
  loadNumber = 0;
const resets = () => ({ x: 50, y: 50, zoom: 100 });
const tabs = [
  ["photos", "images", "Photos"],
  ["brand", "palette", "Brand"],
  ["copy", "sparkles", "Captions"],
];
const database = new Promise((resolve, reject) => {
  const request = indexedDB.open("knightvisual-projects", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("jobs", { keyPath: "id" });
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(new Error("Allow storage to save projects in this browser."));
});
async function records(mode, task) {
  const db = await database;
  return new Promise((resolve, reject) => {
    const tx = db.transaction("jobs", mode);
    const request = task(tx.objectStore("jobs"));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () =>
      reject(new Error("Browser storage is full or unavailable. Download a kit to keep your work."));
  });
}
let pendingSave;
export async function savedProjects(owner) {
  if (pendingSave) await pendingSave;
  const rows = await records("readonly", (store) => store.getAll());
  return rows.filter((p) => p.owner === owner).sort((a, b) => b.updated - a.updated);
}
export async function openProject(id) {
  const job = await records("readonly", (store) => store.get(id));
  if (!job || job.owner !== state.user?.id) throw new Error("Project unavailable in this account.");
  draft = job;
  images = {};
  activeTab = "photos";
  cropSide = draft.after ? "after" : "before";
  channel = "Instagram";
}
export async function removeProject(id) {
  const job = await records("readonly", (store) => store.get(id));
  if (job?.owner === state.user?.id) await records("readwrite", (store) => store.delete(id));
  if (draft?.id === id) clearStudio();
}
export function clearStudio() {
  draft = null;
  images = {};
  loadNumber++;
}
export function resetDraft(index = null) {
  const ex = examples[index];
  draft = {
    id: crypto.randomUUID(),
    dirty: false,
    format: "square",
    layout: "stack",
    split: 50,
    stage: ex ? "complete" : "progress",
    crop: { before: resets(), after: resets() },
    before: ex ? photos(index, "before") : "",
    after: ex ? photos(index, "after") : "",
    logo: "",
    business: ex?.business || state.user?.business || "",
    service: ex?.service || "",
    city: ex?.city || "",
    notes: ex?.notes || "",
    tone: "Professional",
    labels: true,
    branding: true,
    color: state.user?.color || "#dbff55",
    captions: null,
    owner: null,
  };
  images = {};
  activeTab = "photos";
  cropSide = "after";
  channel = "Instagram";
}
export function studioView(logo) {
  if (!draft) resetDraft();
  return `<header class="studio-top">${logo}<span class="studio-label">Studio</span>
    <div class="inline"><button class="link" aria-label="My projects" data-studio="library">${icon("folder-open", 18)} <span>My projects</span></button>
    <button class="btn small ghost" aria-label="Save" data-studio="save">${icon("save", 17)} <span>Save</span></button>
    <button class="btn small" data-studio="export">${icon("download", 17)} Export</button></div></header>
    <main id="main" class="studio">
      <section class="workspace"><div class="canvas-toolbar"><button class="plain" data-action="new">${icon("plus", 17)} New</button><div class="segmented formats">${Object.entries(
        formats,
      )
        .map(
          ([key, [w, h, name]]) =>
            `<button data-format="${key}" title="${name} · ${w} × ${h}" aria-pressed="${draft.format === key}">${name}</button>`,
        )
        .join("")}</div>
        <button class="plain" data-studio="expand" aria-label="Expand preview">${icon("expand", 17)}</button></div>
        <div class="artboard">
          <div id="empty-canvas" class="empty-canvas"><div class="stacked-shots">${[2, 0, 1].map((i) => `<img src="${photos(i, "after")}" alt="">`).join("")}</div>
          <h1>Start with your work.</h1><p>Drop in one or two photos, or try a sample project.</p>
          <div class="inline"><button class="btn" data-studio="upload">${icon("upload", 19)} Choose photos</button><button class="btn ghost" data-studio="sample-menu">Try a sample</button></div></div>
          <canvas id="preview" aria-label="Preview of your post" hidden></canvas>
        </div>
        <div class="canvas-info"><span id="size"></span><span>${icon("lock-keyhole", 14)} Photos stay on this device</span></div>
      </section>
      <aside class="inspector"><div class="tab-bar">${tabs.map(([key, ico, title]) => `<button data-tab="${key}" aria-pressed="${key === activeTab}">${icon(ico, 18)}${title}</button>`).join("")}</div>
      <div class="editor-body"></div></aside>
      <input id="image-picker" hidden type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple>
    </main>`;
}
const select = (key, label, items) =>
  `<label>${label}<select data-field="${key}">${items.map(([id, name]) => `<option value="${id}" ${draft[key] === id ? "selected" : ""}>${name}</option>`).join("")}</select></label>`;
const field = (key, label, placeholder, max) =>
  `<label>${label}<input maxlength="${max}" data-field="${key}" placeholder="${placeholder}" value="${html(draft[key])}"></label>`;
const toggle = (key, name) =>
  `<label class="toggle"><input type="checkbox" data-field="${key}" ${draft[key] ? "checked" : ""}>${name}</label>`;
const stage = () =>
  select("stage", "Project status", [
    ["complete", "Completed"],
    ["progress", "In progress"],
    ["inspection", "Inspection only"],
  ]);
const uploadSlot = (
  side,
  title,
) => `<div class="slot"><button data-pick="${side}" class="file-slot" aria-label="Choose ${title.toLowerCase()}">${draft[side] ? `<img src="${draft[side]}" alt="">` : icon("image-plus", 23)}<span>${title}</span></button>
  ${draft[side] ? `<button class="round erase" aria-label="Remove ${title.toLowerCase()}" data-erase="${side}">${icon("x", 15)}</button>` : ""}</div>`;
const range = (field, label, value, lo = 0, hi = 100) =>
  `<label class="slider"><span>${label}</span><input data-range="${field}" type="range" min="${lo}" max="${hi}" value="${value}"><output>${value}%</output></label>`;
function photosView() {
  const paired = draft.before && draft.after;
  const single = draft.before || draft.after;
  if (!draft[cropSide] || (draft.layout === "single" && draft.after))
    cropSide = draft.after ? "after" : "before";
  const lastLabel =
    draft.stage === "inspection" ? "Inspection" : draft.stage === "progress" ? "Progress" : "After";
  return `<div class="apart"><h2>Job photos</h2><button class="plain" data-studio="sample-menu">Use a sample</button></div>
    <div class="slot-row">${uploadSlot("before", "Before photo")}${uploadSlot("after", lastLabel + " photo")}</div>
    ${paired ? `<button class="plain swap" data-studio="swap">${icon("repeat-2", 16)} Swap photos</button>` : '<p class="hint">JPG, PNG, AVIF or WebP · Up to 25 MB per photo.</p>'}
    ${stage()}
    ${
      paired
        ? select("layout", "Layout", [
            ["stack", "Stacked"],
            ["split", "Aligned split"],
            ["side", "Side by side"],
            ["single", "Latest photo only"],
          ])
        : ""
    }
    ${paired && draft.layout !== "single" ? range("split", "Split", draft.split, 25, 75) + toggle("labels", "Show photo labels") : ""}
    ${
      single
        ? `<div class="line"></div><div class="apart"><h3>Crop</h3><button class="plain" data-studio="reset-crop">${icon("rotate-ccw", 16)} Reset</button></div>
     ${paired && draft.layout !== "single" ? `<div class="segmented stretch"><button data-crop="before" aria-pressed="${cropSide === "before"}">Before</button><button data-crop="after" aria-pressed="${cropSide === "after"}">${lastLabel}</button></div>` : ""}
     ${range("zoom", "Zoom", draft.crop[cropSide].zoom, 100, 280)}${range("x", "Horizontal", draft.crop[cropSide].x)}${range("y", "Vertical", draft.crop[cropSide].y)}`
        : ""
    }
    <button class="btn full" data-tab="brand">Customize branding</button>`;
}
function brandView() {
  return `<h2>Brand your work</h2>${field("business", "Business name", "Your business", 75)}
    <div class="logo-upload">${uploadSlot("logo", "Business logo")}</div>
    <label>Accent color<div class="inline color-row"><input type="color" data-field="color" value="${draft.color}"><span id="hex">${draft.color.toUpperCase()}</span>
    ${["#dbff55", "#ffad50", "#fffefa", "#81bdff"].map((c) => `<button style="background:${c}" data-swatch="${c}" aria-label="Set color ${c}"></button>`).join("")}</div></label>
    ${toggle("branding", "Show brand watermark")}
    <p class="hint">The business name and accent color can be reused in new projects. Logos stay on this device.</p>
    <button class="btn ghost full" data-studio="defaults">Save brand defaults</button>
    <button class="btn full" data-tab="copy">Write captions</button>`;
}
function copyView() {
  const packet = draft.captions;
  return `<div class="apart"><h2>Post copy</h2>${packet ? '<button class="plain" data-studio="edit-notes">Edit notes</button>' : ""}</div>
    <div id="fields" class="input-stack" ${packet ? "hidden" : ""}>
    ${field("business", "Business name", "Your business", 75)}
    ${field("service", "Service", "e.g. Kitchen remodel", 90)}
    ${field("city", "City (optional)", "e.g. Tampa", 65)}
    ${stage()}
    <label>Public job notes<textarea rows="4" data-field="notes" maxlength="1000" placeholder="What did you do? Mention any work still pending.">${html(draft.notes)}</textarea></label>
    <p class="hint">Leave out names, addresses and access details. AI uses your text to select relevant highlights. The first draft loads a local model (about 38 MB). Your notes stay on this device.</p>
    ${select(
      "tone",
      "Tone",
      ["Professional", "Friendly", "Minimal"].map((x) => [x, x]),
    )}
    <p class="error" role="alert" id="draft-error"></p>
    <button class="btn full" data-studio="draft">${icon("sparkles", 19)}${packet ? "Regenerate captions" : "Draft captions"}</button></div>
    ${
      packet
        ? `<div id="drafts" class="input-stack"><div class="channels">${Object.keys(packet)
            .map((k) => `<button data-channel="${k}" aria-pressed="${channel === k}">${html(k)}</button>`)
            .join("")}</div>
    <label>${channel}<textarea rows="9" id="words" maxlength="4500">${html(packet[channel])}</textarea></label>
    <div class="apart"><span class="hint" id="chars">${packet[channel].length} characters</span><button class="plain" data-studio="copy">${icon("copy", 16)} Copy text</button></div>
    <p class="hint">${draft.localAI ? "Drafted on this device with local AI." : "Drafted from your notes."} Review for accuracy before posting. Edits are included in your export.</p><button class="btn full" data-studio="export">Export post kit</button></div>`
        : ""
    }`;
}
function panel() {
  document
    .querySelectorAll(".tab-bar button")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.tab === activeTab));
  el(".editor-body").innerHTML = { photos: photosView, brand: brandView, copy: copyView }[activeTab]();
}
function repaint() {
  const canvas = el("#preview");
  if (!canvas || !draft) return;
  const empty = !images.before && !images.after;
  canvas.hidden = !empty ? false : true;
  el("#empty-canvas").hidden = !empty;
  el("#size").textContent = `${formats[draft.format][0]} × ${formats[draft.format][1]} px`;
  if (!empty) draw(canvas, draft, images);
  document
    .querySelectorAll("[data-format]")
    .forEach((b) => b.setAttribute("aria-pressed", draft.format === b.dataset.format));
}
async function refreshImages() {
  const seq = ++loadNumber;
  const current = draft;
  const entries = await Promise.all(
    ["before", "after", "logo"]
      .filter((k) => current[k])
      .map(async (side) => [side, await loadImage(current[side])]),
  );
  if (seq !== loadNumber || draft !== current) return;
  images = Object.fromEntries(entries);
  repaint();
}
function switchTab(tab) {
  activeTab = tab;
  panel();
  el(".editor-body").scrollTop = 0;
}
const pairedPhotos = () => Boolean(draft.before && draft.after && draft.layout !== "single");
async function handleFiles(files, side) {
  if (!files.length) return;
  if (files.length > 2 || (side && files.length > 1)) throw new Error("Choose one photo for each slot.");
  const current = draft;
  const values = await Promise.all([...files].map((f) => readPhoto(f, side === "logo")));
  if (current !== draft || !el(".studio")) return;
  const paired = pairedPhotos();
  const keys = side
    ? [side]
    : values.length === 2
      ? ["before", "after"]
      : [draft.after && !draft.before ? "before" : "after"];
  keys.forEach((key, i) => {
    draft[key] = values[i];
    if (key !== "logo") {
      draft.crop[key] = resets();
      cropSide = key;
    }
  });
  if (paired !== pairedPhotos()) draft.captions = null;
  draft.dirty = true;
  await refreshImages();
  panel();
}
function save() {
  if (!images.before && !images.after) return notify("Add a photo to save this project.");
  return requireMember(() => {
    if (pendingSave) return pendingSave;
    const control = el('[data-studio="save"]');
    control.disabled = true;
    control.setAttribute("aria-busy", "true");
    pendingSave = saveCurrentProject().finally(() => {
      control.disabled = false;
      control.removeAttribute("aria-busy");
      pendingSave = null;
    });
    return pendingSave;
  });
}
async function saveCurrentProject() {
  try {
    const user = state.user;
    const shot = document.createElement("canvas");
    const canvas = el("#preview");
    shot.width = 380;
    shot.height = (380 * canvas.height) / canvas.width;
    shot.getContext("2d").drawImage(canvas, 0, 0, shot.width, shot.height);
    const current = draft;
    const snapshot = {
      ...structuredClone(current),
      owner: user.id,
      thumb: shot.toDataURL("image/jpeg", 0.85),
      updated: Date.now(),
      dirty: false,
    };
    const response = await api("reserve", { project: draft.id });
    if (response.user.id !== user.id || state.user?.id !== user.id)
      throw new Error("Your account has changed. Sign in again to save.");
    await records("readwrite", (store) => store.put(snapshot));
    // The account view can start rendering while this device finishes the save.
    Object.assign(user, response.user);
    if (draft !== current) return;
    draft.owner = user.id;
    draft.dirty = Object.keys(current).some(
      (key) =>
        !["updated", "thumb", "dirty"].includes(key) &&
        current[key] !== snapshot[key] &&
        JSON.stringify(current[key]) !== JSON.stringify(snapshot[key]),
    );
    notify("Project saved on this device.");
  } catch (err) {
    if (err.status === 402)
      showDialog(
        `<h2 id="dialog-title">Project limit reached</h2><p>${html(err.message)}</p><a class="btn" href="/pricing">View plans</a>`,
      );
    else notify(err.message);
  }
}
async function generate(button) {
  const { business, service, city, notes, tone, stage } = draft;
  const current = draft;
  const msg = el("#draft-error");
  msg.textContent = "";
  button.disabled = true;
  button.textContent = "Drafting…";
  try {
    const paired = pairedPhotos();
    const reply = await api("captions", { business, service, city, notes, tone, stage, paired });
    if (!draft || paired !== pairedPhotos()) return;
    if (
      current !== draft ||
      [business, service, city, notes, tone, stage].some(
        (v, i) => v !== [draft.business, draft.service, draft.city, draft.notes, draft.tone, draft.stage][i],
      )
    )
      return;
    draft.captions = reply.captions;
    if (!reply.localAI) notify("Using your notes directly while the local model is unavailable.");
    draft.localAI = reply.localAI;
    draft.dirty = true;
    channel = "Instagram";
    if (activeTab === "copy" && el(".editor-body")) switchTab("copy");
  } catch (err) {
    msg.textContent = err.message;
  } finally {
    button.disabled = false;
    button.textContent = "Draft captions";
  }
}
function exportOptions() {
  if (!images.before && !images.after) {
    if (draft.captions) {
      showFile(download(new Blob([allText()], { type: "text/plain;charset=utf-8" }), "captions.txt"));
      return;
    }
    return notify("Choose photos or draft captions first.");
  }
  const [w, h, name] = formats[draft.format];
  showDialog(`<h2 id="dialog-title">Export your work</h2>
    <p>Download a single graphic or all four sizes for social media and your website.</p>
    <div class="input-stack"><button class="btn full" data-download="png">${icon("image")} ${name} PNG · ${w} × ${h}</button>
    <button class="btn ghost full" data-download="kit">${icon("file-archive")} Download full kit (.zip)</button>
    ${draft.captions ? '<button class="link" data-download="words">Captions only (.txt)</button>' : '<button class="link" data-download="captions">Add captions before exporting</button>'}
    <small>${draft.captions ? "Your kit includes the eight editable captions." : "Your kit currently includes photos only."} Check the crop in each size before sharing.</small>
    <p id="export-error" class="error" role="alert"></p></div>`);
  el("#dialog")
    .querySelectorAll("[data-download]")
    .forEach(
      (b) =>
        (b.onclick = async () => {
          if (b.dataset.download === "captions") {
            closeDialog();
            switchTab("copy");
            return;
          }
          const original = b.innerHTML;
          b.disabled = true;
          b.textContent = "Preparing download…";
          try {
            const file = await exportFile(b.dataset.download);
            if (el("#dialog").open) showFile(file);
            else URL.revokeObjectURL(file.url);
          } catch (error) {
            el("#export-error").textContent = error.message;
          } finally {
            b.disabled = false;
            b.innerHTML = original;
          }
        }),
    );
}
function allText() {
  return Object.entries(draft.captions)
    .map(([key, text]) => key.toUpperCase() + "\n" + text)
    .join("\n\n");
}
async function exportFile(kind) {
  const slug =
    draft.service
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "knightvisual";
  await document.fonts.ready;
  if (kind === "words")
    return download(new Blob([allText()], { type: "text/plain;charset=utf-8" }), slug + "-captions.txt");
  if (kind === "png") return download(await png(el("#preview")), slug + "-" + draft.format + ".png");
  const buffer = document.createElement("canvas");
  const zip = await buildKit(
    draft,
    images,
    slug,
    buffer,
    png,
    window.fflate.zipSync,
    draft.captions ? allText() : null,
  );
  return download(new Blob([zip], { type: "application/zip" }), slug + "-kit.zip");
}
function showFile(file) {
  const bytes =
    file.size > 1024 * 1024 ? (file.size / 1048576).toFixed(1) + " MB" : Math.ceil(file.size / 1024) + " KB";
  showDialog(`<h2 id="dialog-title">Your file is ready</h2>
    <p style="overflow-wrap:anywhere">${html(file.name)} · ${bytes}</p>
    ${file.type === "image/png" ? `<img style="display:block;max-height:35vh;max-width:100%;margin:0 auto 12px" alt="Export preview" src="${file.url}">` : ""}
    <p>If your download didn’t start, use the link below.</p>
    <div class="inline" style="flex-wrap:wrap"><a class="btn" href="${file.url}" download="${html(file.name)}">Download again</a>
    <button class="link" data-action="close">Done</button></div>`);
  el("#dialog").addEventListener("close", () => URL.revokeObjectURL(file.url), { once: true });
}
function sampleMenu() {
  showDialog(
    `<h2 id="dialog-title">Choose a sample</h2><p>Explore the studio with these AI-created projects. Choosing one replaces your current draft.</p>${examples.map((ex, i) => `<button class="sample-choice" data-sample-id="${i}"><img src="${photos(i, "after")}" alt="">${ex.name}</button>`).join("")}`,
  );
  el("#dialog")
    .querySelectorAll("[data-sample-id]")
    .forEach((b) => (b.onclick = () => sample(Number(b.dataset.sampleId))));
}
export async function installStudio() {
  const main = el(".studio");
  const picker = el("#image-picker");
  let pendingSide;
  const pick = (side) => {
    pendingSide = side;
    picker.multiple = !side;
    picker.value = "";
    picker.click();
  };
  picker.onchange = () => handleFiles(picker.files, pendingSide).catch((err) => notify(err.message));
  main.ondragover = (e) => {
    e.preventDefault();
    main.classList.add("dragging");
  };
  main.ondragleave = (e) => {
    if (!main.contains(e.relatedTarget)) main.classList.remove("dragging");
  };
  main.ondrop = (e) => {
    e.preventDefault();
    main.classList.remove("dragging");
    handleFiles(e.dataTransfer.files, e.target.closest("[data-pick]")?.dataset.pick).catch((err) =>
      notify(err.message),
    );
  };
  main.oninput = (e) => {
    const b = e.target;
    const { field, range } = b.dataset;
    draft.dirty = true;
    if (range) {
      if (range === "split") draft.split = Number(b.value);
      else draft.crop[cropSide][range] = Number(b.value);
      b.nextElementSibling.textContent = b.value + "%";
      repaint();
      return;
    }
    if (b.id === "words") {
      draft.captions[channel] = b.value;
      el("#chars").textContent = b.value.length + " characters";
      return;
    }
    if (!field) return;
    const paired = pairedPhotos();
    draft[field] = b.type === "checkbox" ? b.checked : b.value;
    if (
      paired !== pairedPhotos() ||
      ["stage", "service", "business", "city", "tone", "notes"].includes(field)
    ) {
      draft.captions = null;
      el('[data-studio="edit-notes"]')?.remove();
      if (el("#drafts")) el("#drafts").hidden = true;
    }
    if (field === "color") el("#hex").textContent = b.value.toUpperCase();
    if (field === "layout" || (field === "stage" && activeTab === "photos")) panel();
    repaint();
  };
  el("#app").onclick = async (e) => {
    if (!main.isConnected) return;
    const b = e.target.closest("button");
    if (!b) return;
    const { tab, studio, format, pick: chosen, erase, crop, swatch, channel: medium } = b.dataset;
    try {
      if (tab) {
        switchTab(tab);
        return;
      }
      if (format) {
        draft.format = format;
        draft.dirty = true;
        repaint();
        return;
      }
      if (chosen) {
        pick(chosen);
        return;
      }
      if (erase) {
        if (erase !== "logo" && pairedPhotos()) draft.captions = null;
        draft[erase] = "";
        draft.dirty = true;
        await refreshImages();
        panel();
        return;
      }
      if (crop) {
        cropSide = crop;
        panel();
        return;
      }
      if (swatch) {
        draft.color = swatch;
        draft.dirty = true;
        panel();
        repaint();
        return;
      }
      if (medium) {
        channel = medium;
        panel();
        return;
      }
      switch (studio) {
        case "library":
            if (pendingSave) await pendingSave;
            if (el("#dialog").open) break;
          requireMember(() => go("/account"));
          break;
        case "save":
          await save();
          break;
        case "export":
          exportOptions();
          break;
        case "draft":
          await generate(b);
          break;
        case "upload":
          pick();
          break;
        case "sample-menu":
          sampleMenu();
          break;
        case "expand":
          if (!images.before && !images.after) {
            pick();
            break;
          }
          showDialog(
            '<h2 class="sr" id="dialog-title">Full graphic</h2><canvas id="full-art"></canvas>',
            "art-dialog",
          );
          draw(el("#full-art"), draft, images);
          break;
        case "swap":
          [draft.before, draft.after] = [draft.after, draft.before];
          [draft.crop.before, draft.crop.after] = [draft.crop.after, draft.crop.before];
          draft.dirty = true;
          await refreshImages();
          panel();
          break;
        case "reset-crop":
          draft.crop[cropSide] = resets();
          draft.dirty = true;
          panel();
          repaint();
          break;
        case "defaults":
          requireMember(async () => {
            state.user = (await api("profile", { business: draft.business, color: draft.color })).user;
            notify("Brand defaults saved.");
          });
          break;
        case "edit-notes":
          el("#fields").hidden = !el("#fields").hidden;
          el("#drafts").hidden = !el("#fields").hidden;
          b.textContent = el("#fields").hidden ? "Edit notes" : "Back to drafts";
          break;
        case "copy":
          try {
            await navigator.clipboard.writeText(draft.captions[channel]);
            notify(channel + " text copied.");
          } catch {
            el("#words").select();
            notify("Text selected. Use your device’s Copy command.");
          }
          break;
      }
    } catch (error) {
      notify(error.message);
    }
  };
  panel();
  await refreshImages();
  document.fonts.ready.then(repaint);
}
window.addEventListener("beforeunload", (e) => {
  if (draft?.dirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});

export async function preserveDraft() {
  if (!state.user || !draft?.dirty) return;
  const id = "pending-" + state.user.id;
  await records("readwrite", (store) => store.put({ id, job: structuredClone(draft) }));
  sessionStorage.setItem("kv-current", id);
  draft.dirty = false;
}
export async function restoreDraft() {
  const id = sessionStorage.getItem("kv-current");
  if (!id || !state.user || id !== "pending-" + state.user.id) return;
  const item = await records("readonly", (store) => store.get(id));
  if (!item?.job) return;
  draft = item.job;
  sessionStorage.removeItem("kv-current");
  await records("readwrite", (store) => store.delete(id));
}
