import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Art } from "./art";
import { W } from "./common";
import { fakeContext } from "./testCanvas";

/** Where each copy landed: drawImage(picture, x, y, w, h). */
function copies(log: string[]) {
  return log.filter((l) => l.startsWith("drawImage(")).map((l) => l.slice(l.indexOf(",") + 1, -1).split(",").map(Number));
}

describe("Art", () => {
  beforeEach(() => {
    vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => fakeContext(false).ctx }) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("paints a picture once and then only copies it", () => {
    const art = new Art();
    const { ctx, log } = fakeContext();
    const paint = vi.fn();
    for (let i = 0; i < 5; i++) art.stamp(ctx, "house", i * 10, 0, 40, 60, paint);
    expect(paint).toHaveBeenCalledTimes(1);
    expect(copies(log)).toHaveLength(5);
    art.reset();
    art.stamp(ctx, "house", 0, 0, 40, 60, paint);
    expect(paint).toHaveBeenCalledTimes(2);
  });

  it("places copies on whole screen pixels", () => {
    const art = new Art();
    art.px = 1.5;
    const { ctx, log } = fakeContext();
    art.stamp(ctx, "a", 10.37, 20.81, 30, 30, () => undefined);
    const [x, y] = copies(log)[0];
    expect(x * 1.5).toBeCloseTo(Math.round(x * 1.5), 6);
    expect(y * 1.5).toBeCloseTo(Math.round(y * 1.5), 6);
    expect(Math.abs(x - 10.37)).toBeLessThan(0.34);
  });

  it.each([-1234.5, 0, 0.4, 9, 11, 299.9, 5000.2])("covers the whole screen with a strip, without gaps, at offset %d", (offset) => {
    for (const px of [1.1, 1.503, 2, 2.5]) {
      const art = new Art();
      art.px = px;
      const { ctx, log } = fakeContext();
      art.strip(ctx, "hills", offset, 0, 300, 50, () => undefined);
      const xs = copies(log);
      expect(xs[0][0]).toBeLessThanOrEqual(-10 + 1 / px); // room for the screen shake
      for (let i = 1; i < xs.length; i++) expect(xs[i][0]).toBeCloseTo(xs[i - 1][0] + xs[i - 1][2], 6);
      const last = xs[xs.length - 1];
      expect(last[0] + last[2]).toBeGreaterThanOrEqual(W + 10);
    }
  });

  it("forgets old pictures but keeps the ones in use", () => {
    const art = new Art();
    const { ctx } = fakeContext(false);
    const kept = vi.fn();
    for (let i = 0; i < 1000; i++) {
      art.nextFrame();
      art.stamp(ctx, "kept", 0, 0, 10, 10, kept);
      art.stamp(ctx, `score ${i}`, 0, 0, 10, 10, () => undefined);
    }
    expect(kept).toHaveBeenCalledTimes(1);
    expect((art as unknown as { items: Map<string, unknown> }).items.size).toBeLessThan(400);
  });

  it("shares light pictures between nearly equal sizes", () => {
    const art = new Art();
    const { ctx } = fakeContext(false);
    for (let i = 0; i < 200; i++) art.glow(ctx, "255,200,90", 50, 50, 50 + Math.sin(i / 9) * 3, 0.5);
    expect((art as unknown as { items: Map<string, unknown> }).items.size).toBeLessThan(5);
  });
});
