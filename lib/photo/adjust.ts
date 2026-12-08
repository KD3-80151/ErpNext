// Pixel adjustments for the photo editor. Pure functions on RGBA arrays (no browser APIs),
// so they can be unit-tested. Alpha is never changed.

export type Adjustments = {
  /** -100 (darker) … 0 … +100 (brighter) */
  brightness: number;
  /** -100 (flatter) … 0 … +100 (punchier) */
  contrast: number;
  /** 0 (off) … 100 (strong) */
  sharpen: number;
};

export const NO_ADJUSTMENTS: Adjustments = { brightness: 0, contrast: 0, sharpen: 0 };

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Returns a new RGBA array with brightness, contrast and sharpening applied. */
export function adjustPixels(src: Uint8ClampedArray, width: number, height: number, a: Adjustments): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(src.length);
  const b = (a.brightness / 100) * 255 * 0.5;
  const c = (a.contrast / 100) * 255;
  const f = (259 * (c + 255)) / (255 * (259 - c));
  // Brightness and contrast in one lookup table.
  const lut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) lut[i] = clamp(f * (i + b - 128) + 128);
  for (let i = 0; i < src.length; i += 4) {
    out[i] = lut[src[i]];
    out[i + 1] = lut[src[i + 1]];
    out[i + 2] = lut[src[i + 2]];
    out[i + 3] = src[i + 3];
  }
  if (a.sharpen <= 0) return out;

  // Sharpen: centre × (1 + 4s) minus the 4 neighbours × s. Edges are left as they are.
  const s = (a.sharpen / 100) * 0.8;
  const base = out.slice();
  const row = width * 4;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * row + x * 4;
      for (let ch = 0; ch < 3; ch++) {
        const k = i + ch;
        out[k] = clamp(base[k] * (1 + 4 * s) - s * (base[k - 4] + base[k + 4] + base[k - row] + base[k + row]));
      }
    }
  }
  return out;
}

/**
 * Where to draw the photo inside the output frame. Offsets are fractions of the frame.
 * fill: the photo covers the frame (background kept). Otherwise the piece is fitted inside,
 * leaving `padding` (fraction of the frame, each side) around it, then zoomed.
 */
export function placeSubject(
  frame: { w: number; h: number },
  subject: { w: number; h: number },
  opts: { zoom: number; offsetX: number; offsetY: number; fill: boolean; padding?: number },
) {
  const pad = Math.min(0.4, Math.max(0, opts.padding ?? 0.12));
  const fit = opts.fill
    ? Math.max(frame.w / subject.w, frame.h / subject.h)
    : Math.min((frame.w * (1 - 2 * pad)) / subject.w, (frame.h * (1 - 2 * pad)) / subject.h);
  const scale = fit * opts.zoom;
  const w = subject.w * scale;
  const h = subject.h * scale;
  return { x: (frame.w - w) / 2 + opts.offsetX * frame.w, y: (frame.h - h) / 2 + opts.offsetY * frame.h, w, h };
}

/**
 * Smallest box around the visible (non-transparent) pixels: the piece after background removal.
 * Returns null when nothing is visible.
 */
export function alphaBounds(rgba: Uint8ClampedArray, width: number, height: number, threshold = 24) {
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (rgba[row + x * 4 + 3] > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

export const EXPORT_SIZES = [
  { id: "1080x1080", w: 1080, h: 1080, label: "Square 1080 × 1080", hint: "Instagram, WhatsApp" },
  { id: "1080x1350", w: 1080, h: 1350, label: "Portrait 1080 × 1350", hint: "Instagram post" },
  { id: "2000x2000", w: 2000, h: 2000, label: "Large 2000 × 2000", hint: "Marketplaces (white)" },
] as const;
export type ExportSizeId = (typeof EXPORT_SIZES)[number]["id"];
