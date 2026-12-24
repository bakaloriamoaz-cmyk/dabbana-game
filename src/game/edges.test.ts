import { describe, expect, it } from "vitest";
import { Art } from "./art";
import { H, W, type View } from "./common";
import { Edges, type Scene } from "./edges";
import { fakeContext } from "./testCanvas";
import { createThemes } from "./themes";

function strip() {
  const { ctx, log } = fakeContext();
  const el = { width: 0, height: 0, style: {} as Record<string, string>, getContext: () => ctx };
  return { el, log, canvas: el as unknown as HTMLCanvasElement };
}

function scene(over: Partial<Scene> = {}): Scene {
  const { ctx } = fakeContext(false);
  const view: View = { c: ctx, art: new Art(), t: 0, bg: 0, flyX: 104, flyY: 300, vy: 0, top: 0, run: 0 };
  return { view, theme: createThemes()[0], pillars: () => undefined, flyer: () => undefined, jolt: [0, 0], veils: [], ...over };
}

describe("a screen taller than the picture", () => {
  it("is filled exactly, with whole screen pixels", () => {
    const sky = strip();
    const soil = strip();
    new Edges(sky.canvas, soil.canvas).fit(W, 160, 2);
    expect(parseInt(sky.el.style.height) + parseInt(soil.el.style.height)).toBe(160);
    expect([sky.el.width, sky.el.height]).toEqual([W * 2, 192]);
    expect([soil.el.width, soil.el.height]).toEqual([W * 2, 128]);
  });

  it("shows the pillars up to its top, and no further than they are long", () => {
    const tops: number[] = [];
    for (const spare of [160, 900]) {
      const edges = new Edges(strip().canvas, strip().canvas);
      edges.fit(W, spare, 2);
      edges.paint(scene({ pillars: (v) => tops.push(v.top) }));
    }
    expect(tops).toEqual([-96, -150]);
  });

  it("darkens together with the picture", () => {
    const sky = strip();
    const soil = strip();
    const edges = new Edges(sky.canvas, soil.canvas);
    edges.fit(W, 160, 1);
    edges.paint(scene({ veils: ["rgba(1,2,3,0.5)"] }));
    for (const { log } of [sky, soil]) expect(log.at(-2)).toBe("fillStyle=rgba(1,2,3,0.5)");
  });

  it("draws nothing when the picture fills the screen", () => {
    const sky = strip();
    const soil = strip();
    const edges = new Edges(sky.canvas, soil.canvas);
    edges.fit((W / H) * 800, 0, 1);
    edges.paint(scene());
    expect([...sky.log, ...soil.log]).toEqual([]);
    expect(sky.el.style.display).toBe("none");
  });
});
