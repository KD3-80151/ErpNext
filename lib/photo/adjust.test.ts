import { describe, expect, it } from "vitest";
import { adjustPixels, NO_ADJUSTMENTS, placeSubject } from "./adjust";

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
    expect(Math.round(fit.w)).toBe(860); // 86% of the frame, leaving a margin
    expect(placeSubject({ w: 1000, h: 1000 }, { w: 1000, h: 1000 }, { zoom: 1, offsetX: 0.1, offsetY: 0, fill: true }).x).toBe(100);
  });
});
