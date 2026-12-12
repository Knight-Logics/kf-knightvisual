export const formats = {
  square: [1080, 1080, "Square"],
  portrait: [1080, 1350, "Portrait"],
  story: [1080, 1920, "Story"],
  wide: [1200, 630, "Landscape"],
};
export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Unable to load this photo. Try a JPEG, PNG or WebP file."));
    image.src = src;
  });
}
export async function readPhoto(file, logo = false) {
  if (!/^image\/(png|webp|jpeg|avif)$/i.test(file.type) || file.size > 25 * 1024 * 1024)
    throw new Error("Choose a JPG, PNG, WebP or AVIF file up to 25 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const scale = Math.min(1, (logo ? 640 : 2800) / Math.max(image.width, image.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(image.width * scale));
    c.height = Math.max(1, Math.round(image.height * scale));
    c.getContext("2d").drawImage(image, 0, 0, c.width, c.height);
    return c.toDataURL(logo ? "image/png" : "image/jpeg", 0.94);
  } finally {
    URL.revokeObjectURL(url);
  }
}
function crop(ctx, image, settings, x, y, w, h) {
  const scale = (Math.max(w / image.width, h / image.height) * settings.zoom) / 100;
  const cw = w / scale,
    ch = h / scale;
  const sx = ((image.width - cw) * settings.x) / 100,
    sy = ((image.height - ch) * settings.y) / 100;
  ctx.drawImage(image, sx, sy, cw, ch, x, y, w, h);
}
function badge(ctx, label, x, y, side, scale, color) {
  ctx.font = `bold ${Math.round(scale * 21)}px "DM Sans",sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const w = ctx.measureText(label).width + 52 * scale;
  const left = side === "left" ? x : x - w;
  ctx.fillStyle = "#101210da";
  ctx.beginPath();
  ctx.roundRect(left, y, w, 51 * scale, 25 * scale);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(left + 21 * scale, y + 25 * scale, 5 * scale, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = "white";
  ctx.fillText(label, left + 34 * scale, y + 26 * scale);
}
export function draw(canvas, job, images, format = job.format) {
  const [w, h] = formats[format];
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const scale = w / 1080;
  const inset = 34 * scale,
    after = images.after,
    before = images.before;
  const pair = before && after && job.layout !== "single";
  const vertical = job.layout === "stack";
  const original = vertical ? Math.round((h * job.split) / 100) : Math.round((w * job.split) / 100);
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#272a24";
  ctx.fillRect(0, 0, w, h);
  if (!after && !before) return;
  if (!pair) {
    const side = after ? "after" : "before";
    crop(ctx, images[side], job.crop[side], 0, 0, w, h);
  } else if (vertical) {
    crop(ctx, before, job.crop.before, 0, 0, w, original);
    crop(ctx, after, job.crop.after, 0, original, w, h - original);
  } else if (job.layout === "side") {
    crop(ctx, before, job.crop.before, 0, 0, original, h);
    crop(ctx, after, job.crop.after, original, 0, w - original, h);
  } else {
    crop(ctx, before, job.crop.before, 0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(original, 0, w - original, h);
    ctx.clip();
    crop(ctx, after, job.crop.after, 0, 0, w, h);
    ctx.restore();
  }
  if (pair) {
    ctx.fillStyle = "white";
    if (vertical) ctx.fillRect(0, original - 2, w, 4);
    else ctx.fillRect(original - 2, 0, 4, h);
  }
  if (job.labels && pair) {
    const labels = {
      complete: ["Before", "After"],
      progress: ["Before", "In progress"],
      inspection: ["Site view", "Inspection"],
    }[job.stage];
    badge(ctx, labels[0], inset, inset, "left", scale, "#fff");
    badge(
      ctx,
      labels[1],
      vertical ? inset : w - inset,
      vertical ? original + inset : inset,
      vertical ? "left" : "right",
      scale,
      job.color,
    );
  }
  if (job.branding && (job.business || images.logo)) {
    const grad = ctx.createLinearGradient(0, h - 215 * scale, 0, h);
    grad.addColorStop(0, "#07090600");
    grad.addColorStop(1, "#070906db");
    ctx.fillStyle = grad;
    ctx.fillRect(0, h - 215 * scale, w, 215 * scale);
    let x = inset;
    if (images.logo) {
      const ratio = Math.min((160 * scale) / images.logo.width, (76 * scale) / images.logo.height);
      const lw = images.logo.width * ratio,
        lh = images.logo.height * ratio;
      ctx.drawImage(images.logo, x, h - inset - lh, lw, lh);
      x += lw + 20 * scale;
    } else {
      ctx.fillStyle = job.color;
      ctx.fillRect(x, h - inset - 48 * scale, 7 * scale, 48 * scale);
      x += 22 * scale;
    }
    ctx.font = `bold ${Math.round(38 * scale)}px "DM Sans",sans-serif`;
    ctx.fillStyle = "white";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(job.business, x, h - inset + 1, w - inset - x);
  }
}
export function png(canvas) {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Unable to export this graphic."))),
      "image/png",
    ),
  );
}
export async function buildKit(job, images, slug, buffer, encode, zip, copy) {
  const files = {};
  for (const key of Object.keys(formats)) {
    draw(buffer, job, images, key);
    files[slug + "-" + key + ".png"] = new Uint8Array(await (await encode(buffer)).arrayBuffer());
  }
  if (copy) files["captions.txt"] = new TextEncoder().encode(copy);
  return zip(files, { level: 0 });
}
export function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  return { url, name, size: blob.size, type: blob.type };
}
