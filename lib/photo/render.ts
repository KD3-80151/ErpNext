// Browser-only drawing for the photo studio: backgrounds, cut-out, framing, logo and text.
// Shared by the single-photo editor and batch mode.
import { adjustPixels, alphaBounds, placeSubject, type Adjustments } from "./adjust";

export const BACKGROUNDS = [
  { id: "white", label: "White", swatch: "#ffffff" },
  { id: "grey", label: "Soft grey", swatch: "linear-gradient(135deg,#f7f7f7,#c9c9c9)" },
  { id: "black-velvet", label: "Black velvet", swatch: "radial-gradient(circle,#2e2e2e,#060606)" },
  { id: "maroon-velvet", label: "Maroon velvet", swatch: "radial-gradient(circle,#8a2533,#2a0910)" },
  { id: "beige-silk", label: "Beige silk", swatch: "linear-gradient(135deg,#f5e9d4,#dcc49b,#f3e3c6)" },
  { id: "marble", label: "Marble", swatch: "linear-gradient(135deg,#ffffff,#ececec 40%,#d6d6d6 41%,#f4f4f4 44%,#fafafa)" },
] as const;
export type BackgroundId = (typeof BACKGROUNDS)[number]["id"];

export function canvasOf(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export function scaled(src: CanvasImageSource & { width: number; height: number }, maxSide: number) {
  const k = Math.min(1, maxSide / Math.max(src.width, src.height));
  const c = canvasOf(src.width * k, src.height * k);
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export function rotated(src: HTMLCanvasElement, quarterTurns: number) {
  const q = ((quarterTurns % 4) + 4) % 4;
  if (q === 0) return src;
  const c = q % 2 ? canvasOf(src.height, src.width) : canvasOf(src.width, src.height);
  const ctx = c.getContext("2d")!;
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((q * Math.PI) / 2);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}

/**
 * The jewellery itself: rotated and adjusted. With a cut-out mask the background is removed and
 * the picture is trimmed to the piece, so it can be centred and sized automatically.
 */
export function buildSubject(src: HTMLCanvasElement, mask: HTMLCanvasElement | null, turns: number, adj: Adjustments) {
  const r = rotated(src, turns);
  let out = canvasOf(r.width, r.height);
  const ctx = out.getContext("2d", { willReadFrequently: Boolean(mask) })!;
  if (adj.brightness || adj.contrast || adj.sharpen) {
    const img = r.getContext("2d")!.getImageData(0, 0, r.width, r.height);
    ctx.putImageData(new ImageData(adjustPixels(img.data, r.width, r.height, adj), r.width, r.height), 0, 0);
  } else {
    ctx.drawImage(r, 0, 0);
  }
  if (mask) {
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(rotated(mask, turns), 0, 0, out.width, out.height);
    ctx.globalCompositeOperation = "source-over";
    const box = alphaBounds(ctx.getImageData(0, 0, out.width, out.height).data, out.width, out.height);
    if (box) {
      const trimmed = canvasOf(box.w, box.h);
      trimmed.getContext("2d")!.drawImage(out, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
      out = trimmed;
    }
  }
  return out;
}

// ---------- Backgrounds (drawn, so no image files are needed)

/** Small repeatable random numbers, so a background looks the same every time. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function velvetNoise(ctx: CanvasRenderingContext2D, W: number, H: number, strength: number) {
  const tile = canvasOf(128, 128);
  const t = tile.getContext("2d")!;
  const img = t.createImageData(128, 128);
  const rnd = seeded(7);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = rnd() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = strength;
  }
  t.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = ctx.createPattern(tile, "repeat")!;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function radial(ctx: CanvasRenderingContext2D, W: number, H: number, inner: string, outer: string) {
  const g = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.05, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

export function drawBackground(ctx: CanvasRenderingContext2D, W: number, H: number, id: BackgroundId) {
  switch (id) {
    case "white":
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, W, H);
      return;
    case "grey":
      radial(ctx, W, H, "#fbfbfb", "#c4c4c4");
      return;
    case "black-velvet":
      radial(ctx, W, H, "#343434", "#050505");
      velvetNoise(ctx, W, H, 26);
      return;
    case "maroon-velvet":
      radial(ctx, W, H, "#962a39", "#25070d");
      velvetNoise(ctx, W, H, 30);
      return;
    case "beige-silk": {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, "#f6ead6");
      g.addColorStop(1, "#dcc49b");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // Soft folds of sheen across the cloth.
      for (let i = 0; i < 5; i++) {
        const y = (H * (i + 0.5)) / 5;
        const band = ctx.createLinearGradient(0, y - H * 0.12, 0, y + H * 0.12);
        band.addColorStop(0, "rgba(255,255,255,0)");
        band.addColorStop(0.5, "rgba(255,250,240,0.35)");
        band.addColorStop(1, "rgba(255,255,255,0)");
        ctx.save();
        ctx.translate(W / 2, y);
        ctx.rotate(-0.35);
        ctx.translate(-W / 2, -y);
        ctx.fillStyle = band;
        ctx.fillRect(-W, y - H * 0.12, W * 3, H * 0.24);
        ctx.restore();
      }
      return;
    }
    case "marble": {
      radial(ctx, W, H, "#ffffff", "#ececec");
      const rnd = seeded(42);
      ctx.save();
      ctx.lineCap = "round";
      for (let v = 0; v < 9; v++) {
        ctx.beginPath();
        let x = rnd() * W * 1.2 - W * 0.1;
        let y = -H * 0.05;
        ctx.moveTo(x, y);
        while (y < H * 1.05) {
          const nx = x + (rnd() - 0.45) * W * 0.12;
          const ny = y + H * (0.05 + rnd() * 0.08);
          ctx.quadraticCurveTo(x + (rnd() - 0.5) * W * 0.1, (y + ny) / 2, nx, ny);
          x = nx;
          y = ny;
        }
        const grey = 150 + Math.round(rnd() * 60);
        ctx.strokeStyle = `rgba(${grey},${grey},${grey + 6},${0.18 + rnd() * 0.25})`;
        ctx.lineWidth = (0.6 + rnd() * 2.4) * (W / 1080);
        ctx.filter = `blur(${(W / 1080) * (0.4 + rnd())}px)`;
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
  }
}

const isDark = (id: BackgroundId) => id === "black-velvet" || id === "maroon-velvet";

export type Look = {
  zoom: number;
  offsetX: number;
  offsetY: number;
  /** Space around the piece (fraction of the frame, each side), after background removal. */
  padding: number;
  background: BackgroundId;
  watermark: boolean;
  watermarkOpacity: number;
  text: boolean;
  textValue: string;
};

export const DEFAULT_LOOK: Omit<Look, "watermark"> = {
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  padding: 0.12,
  background: "white",
  watermarkOpacity: 0.3,
  text: false,
  textValue: "",
};

/** Draws the final picture: background, piece with soft shadow, logo watermark and optional text. */
export function compose(target: HTMLCanvasElement, subject: HTMLCanvasElement, cutOut: boolean, look: Look, logo: ImageBitmap | null) {
  const W = target.width;
  const H = target.height;
  const ctx = target.getContext("2d")!;
  if (cutOut) drawBackground(ctx, W, H, look.background);
  else {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
  }
  const p = placeSubject({ w: W, h: H }, { w: subject.width, h: subject.height }, { ...look, fill: !cutOut });
  ctx.imageSmoothingQuality = "high";
  if (cutOut) {
    ctx.save();
    ctx.shadowColor = isDark(look.background) ? "rgba(0,0,0,0.55)" : "rgba(60,40,20,0.22)";
    ctx.shadowBlur = W * 0.03;
    ctx.shadowOffsetY = W * 0.014;
    ctx.drawImage(subject, p.x, p.y, p.w, p.h);
    ctx.restore();
  } else {
    ctx.drawImage(subject, p.x, p.y, p.w, p.h);
  }

  if (look.watermark && logo) {
    const lw = W * 0.16;
    const lh = (logo.height / logo.width) * lw;
    ctx.save();
    ctx.globalAlpha = look.watermarkOpacity;
    ctx.drawImage(logo, W - lw - W * 0.035, H - lh - W * 0.035, lw, lh);
    ctx.restore();
  }

  const text = look.text ? look.textValue.trim() : "";
  if (text) {
    const size = Math.round(W * 0.032);
    ctx.font = `600 ${size}px ui-sans-serif, system-ui, sans-serif`;
    const tw = ctx.measureText(text).width;
    const pad = size * 0.55;
    const x = W * 0.035;
    const y = H - W * 0.035 - size - pad * 2;
    const dark = cutOut && isDark(look.background);
    ctx.fillStyle = dark ? "rgba(0,0,0,0.45)" : "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.roundRect(x, y, tw + pad * 2, size + pad * 2, size * 0.5);
    ctx.fill();
    ctx.fillStyle = dark ? "#f5e7c8" : "#2a1f19";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + pad, y + pad + size / 2);
  }
}

export async function toBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((res) => canvas.toBlob(res, type, quality));
}

/** WebP for storage (JPEG on browsers that cannot write WebP), kept under the 3 MB limit. */
export async function exportForStorage(canvas: HTMLCanvasElement) {
  for (const q of [0.9, 0.82, 0.72, 0.6]) {
    const webp = await toBlob(canvas, "image/webp", q);
    const blob = webp && webp.type === "image/webp" ? webp : await toBlob(canvas, "image/jpeg", q);
    if (blob && blob.size < 2.9 * 1024 * 1024) return blob;
  }
  throw new Error("The photo is too large to save. Try a smaller size.");
}

/** Opens a photo file at working size, or throws a friendly error. */
export async function openPhoto(file: File, maxSide: number) {
  try {
    const bmp = await createImageBitmap(file);
    const full = scaled(bmp, maxSide);
    bmp.close();
    return full;
  } catch {
    throw new Error(
      `${file.name}: this photo format cannot be opened here. Use JPG or PNG (iPhone: Settings → Camera → Formats → Most Compatible).`,
    );
  }
}

type RemoveProgress = (message: string, percent: number | null) => void;

/** Background removal on this device. Returns a mask canvas the same size as the photo. */
export async function removeBackgroundMask(photo: HTMLCanvasElement, onProgress?: RemoveProgress) {
  // Loaded only when needed: the AI library is large.
  const { removeBackground } = await import("@imgly/background-removal");
  const input = await toBlob(photo, "image/png", 1);
  if (!input) throw new Error("Could not read the photo.");
  const fetched: Record<string, [number, number]> = {};
  const result = await removeBackground(input, {
    model: "isnet_fp16",
    output: { format: "image/png", quality: 1 },
    progress: (key, current, total) => {
      if (!onProgress) return;
      if (key.startsWith("fetch")) {
        fetched[key] = [current, total];
        const [c, t] = Object.values(fetched).reduce((a, [x, y]) => [a[0] + x, a[1] + y], [0, 0]);
        onProgress("Downloading the AI model (first time only, then saved on this device)", t ? Math.round((c / t) * 100) : null);
      } else {
        onProgress("Removing background…", null);
      }
    },
  });
  const bmp = await createImageBitmap(result);
  const mask = canvasOf(photo.width, photo.height);
  mask.getContext("2d")!.drawImage(bmp, 0, 0, mask.width, mask.height);
  bmp.close();
  return mask;
}

/** Uploads the original and the finished picture into the shop's folder. Returns their paths. */
export async function uploadPair(
  bucket: { upload: (path: string, blob: Blob, opts: { contentType: string; cacheControl: string }) => Promise<{ error: { message: string } | null }> },
  shopId: string,
  original: Blob,
  processed: Blob,
) {
  const id = crypto.randomUUID();
  const ext = (b: Blob) => (b.type === "image/webp" ? "webp" : "jpg");
  const paths = [`${shopId}/originals/${id}.${ext(original)}`, `${shopId}/studio/${id}.${ext(processed)}`] as const;
  for (const [path, blob] of [
    [paths[0], original],
    [paths[1], processed],
  ] as const) {
    const { error } = await bucket.upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
    if (error) throw new Error(`Upload failed: ${error.message}`);
  }
  return paths;
}
