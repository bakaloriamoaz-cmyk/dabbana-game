import { describe, expect, it } from "vitest";
import { Art } from "../art";
import { GROUND_Y, PILLAR_W, type PillarView, type Theme } from "../common";
import { fakeContext } from "../testCanvas";
import { createThemes } from "./index";

const pillar = (over: Partial<PillarView> = {}): PillarView => ({ id: 1, x: 100, gapY: 300, gap: 140, pal: 0, ...over });

function drawPillar(theme: Theme, p: PillarView): string[] {
  const { ctx, log } = fakeContext();
  theme.pillar({ c: ctx, art: new Art(), t: 100, bg: 0, flyX: 104, flyY: 300, vy: 0, top: 0, run: 0 }, p);
  return log;
}

describe("theme list", () => {
  it("starts with the style documented as the default", () => {
    expect(createThemes()[0].id).toBe("classic");
  });

  it("has unique ids (they are the save-file keys)", () => {
    const ids = createThemes().map((th) => th.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every style its own name", () => {
    const names = createThemes().map((th) => th.label);
    expect(new Set(names).size).toBe(names.length);
    for (const th of createThemes()) expect(th.title.filter(Boolean).join(" ")).toBe(th.label); // the menu shows both
  });
});

describe.each(createThemes().map((th) => [th.id, th] as const))("%s obstacles", (_id, theme) => {
  // ids pick the obstacle variant (lady, chairs, building…), so go through a good number of them
  const cases = Array.from({ length: 40 }, (_, i) => pillar({ id: i + 1, gapY: 170 + ((i * 53) % 210), gap: 132 + (i % 27) }));

  it("have a solid area that matches the promised gap", () => {
    for (const p of cases) {
      const { top, bottom } = theme.hit(p);
      const topEnd = Math.max(...top.map(([, y]) => y));
      const bottomEnd = Math.min(...bottom.map(([, y]) => y));
      expect(Math.abs(topEnd - (p.gapY - p.gap / 2))).toBeLessThanOrEqual(1);
      expect(Math.abs(bottomEnd - (p.gapY + p.gap / 2))).toBeLessThanOrEqual(1);
      expect(Math.min(...top.map(([, y]) => y))).toBeLessThanOrEqual(0);
      expect(Math.max(...bottom.map(([, y]) => y))).toBeGreaterThanOrEqual(GROUND_Y);
    }
  });

  it("stay within a few pixels of the pillar width", () => {
    const width = theme.pillarWidth ?? PILLAR_W;
    for (const p of cases) {
      const { top, bottom } = theme.hit(p);
      for (const [x] of [...top, ...bottom]) {
        expect(x).toBeGreaterThanOrEqual(p.x - 5);
        expect(x).toBeLessThanOrEqual(p.x + width + 5);
      }
    }
  });

  it("look the same every time the same frame is drawn (no flicker)", () => {
    for (const p of cases.slice(0, 8)) expect(drawPillar(theme, p)).toEqual(drawPillar(theme, p));
  });

  it("change colour with the palette", () => {
    const looks = [0, 1, 2, 3].map((pal) => {
      // over a few ids, because not every variant uses the palette
      return [1, 2, 3, 4, 5, 6, 7, 8].map((id) => drawPillar(theme, pillar({ id, pal })).join("\n")).join("\n");
    });
    expect(new Set(looks).size).toBe(4);
  });
});
