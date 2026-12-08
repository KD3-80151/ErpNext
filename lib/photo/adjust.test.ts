import { describe, expect, it } from "vitest";
import { adjustPixels, alphaBounds, NO_ADJUSTMENTS, placeSubject } from "./adjust";

const px = (...rgba: number[]) => new Uint8ClampedArray(rgba);

describe("photo adjustments", () => {
  it("changes nothing at zero", () => {
    expect([...adjustPixels(px(10, 128, 250, 200), 1, 1, NO_ADJUSTMENTS)]).toEqual([10, 128, 250, 200]);
  });
  it("brightens and darkens, keeping alpha", () => {
    const up = adjustPixels(px(100, 100, 100, 77), 1, 1, { brightness: 40, contrast: 0, sharpen: 0 });
    expect(up[0]).toBeGreaterThan(100);
    expect(up[3]).toBe(77);
    expect(adjustPixels(px(100, 100, 100, 255), 1, 1, { brightness: -40, contrast: 0, sharpen: 0 })[0]).toBeLessThan(100);
    expect(adjustPixels(px(250, 250, 250, 255), 1, 1, { brightness: 100, contrast: 0, sharpen: 0 })[0]).toBe(255);
  });
  it("contrast pushes away from mid-grey", () => {
    const r = adjustPixels(px(60, 128, 200, 255), 1, 1, { brightness: 0, contrast: 50, sharpen: 0 });
    expect(r[0]).toBeLessThan(60);
    expect(r[1]).toBe(128);
    expect(r[2]).toBeGreaterThan(200);
  });
  it("sharpen makes a bright centre pixel brighter than its flat neighbours", () => {
    const w = 3, h = 3, data = new Uint8ClampedArray(w * h * 4).fill(100);
    for (let i = 3; i < data.length; i += 4) data[i] = 255;
    data[4 * 4] = 150; // centre red
    const out = adjustPixels(data, w, h, { brightness: 0, contrast: 0, sharpen: 100 });
    expect(out[4 * 4]).toBeGreaterThan(150);
    expect(out[0]).toBe(100); // edge pixel unchanged
  });
  it("fits or fills the photo in the frame", () => {
    expect(placeSubject({ w: 1000, h: 1000 }, { w: 2000, h: 1000 }, { zoom: 1, offsetX: 0, offsetY: 0, fill: true })).toEqual({ x: -500, y: 0, w: 2000, h: 1000 });
    const fit = placeSubject({ w: 1000, h: 1000 }, { w: 2000, h: 1000 }, { zoom: 1, offsetX: 0, offsetY: 0, fill: false });
    expect(Math.round(fit.w)).toBe(760); // 12% padding each side by default
    expect(fit.x).toBe(120);
    const tall = placeSubject({ w: 1080, h: 1350 }, { w: 100, h: 400 }, { zoom: 1, offsetX: 0, offsetY: 0, fill: false, padding: 0.1 });
    expect(tall.h).toBeCloseTo(1080); // limited by height: 1350 × 0.8
    expect(tall.y).toBeCloseTo(135);
    expect(placeSubject({ w: 1000, h: 1000 }, { w: 1000, h: 1000 }, { zoom: 1, offsetX: 0.1, offsetY: 0, fill: true }).x).toBe(100);
  });
});

describe("finding the piece after background removal", () => {
  const img = (w: number, h: number, visible: [number, number][]) => {
    const d = new Uint8ClampedArray(w * h * 4);
    for (const [x, y] of visible) d[(y * w + x) * 4 + 3] = 255;
    return d;
  };
  it("returns the box around visible pixels", () => {
    expect(alphaBounds(img(10, 8, [[2, 3], [6, 5], [4, 1]]), 10, 8)).toEqual({ x: 2, y: 1, w: 5, h: 5 });
  });
  it("ignores faint edge noise and empty images", () => {
    const d = img(4, 4, [[1, 1]]);
    d[(3 * 4 + 3) * 4 + 3] = 10; // almost transparent speck
    expect(alphaBounds(d, 4, 4)).toEqual({ x: 1, y: 1, w: 1, h: 1 });
    expect(alphaBounds(new Uint8ClampedArray(16), 2, 2)).toBeNull();
  });
});
