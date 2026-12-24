import { describe, expect, it } from "vitest";
import { CAPS, Quality } from "./quality";

/** Feed `n` frames of `ms` each to a screen that could show `full` pixels per unit. */
function run(q: Quality, n: number, ms: number | (() => number), full = 3) {
  let changes = 0;
  for (let i = 0; i < n; i++) if (q.frame(typeof ms === "number" ? ms : ms(), Math.min(full, q.cap))) changes++;
  return changes;
}

describe("Quality", () => {
  it("stays sharp on a device that keeps up", () => {
    const q = new Quality();
    expect(run(q, 2000, 16.7)).toBe(0);
    expect(q.level).toBe(0);
  });

  it("stays sharp on a 50 Hz screen", () => {
    const q = new Quality();
    expect(run(q, 2000, 20)).toBe(0);
  });

  it("goes down one step at a time until the game is smooth", () => {
    const q = new Quality();
    run(q, 1000, () => 16.7 * Math.max(1, (q.cap / 1.5) ** 2));
    expect(q.cap).toBe(1.5);
  });

  it("reacts within two seconds", () => {
    const q = new Quality();
    run(q, 60, 30);
    expect(q.level).toBe(1);
  });

  it("skips sizes that are not smaller than what the window shows", () => {
    const q = new Quality();
    run(q, 60, 40, 1.8);
    expect(q.cap).toBe(1.5);
  });

  it("keeps the smallest size when that helps but is still not enough", () => {
    const q = new Quality();
    run(q, 1000, () => 40 + q.cap * 20);
    expect(q.level).toBe(CAPS.length - 1);
  });

  it("gives the sharp picture back when the size makes no difference (30 Hz screen)", () => {
    const q = new Quality();
    run(q, 1000, 33.3);
    expect(q.level).toBe(0);
    expect(run(q, 1000, 33.3)).toBe(0);
  });

  it("ignores the gap left by a hidden tab", () => {
    const q = new Quality();
    run(q, 40, 16.7);
    expect(q.frame(60_000, 2)).toBe(false);
    run(q, 200, 16.7);
    expect(q.level).toBe(0);
  });

  it("tries a sharper level again only once, after a long smooth stretch", () => {
    const q = new Quality(1);
    expect(q.retry()).toBe(false);
    run(q, 700, 16.7);
    expect(q.retry()).toBe(true);
    expect(q.level).toBe(0);
    run(q, 60, 30);
    expect(q.level).toBe(1);
    run(q, 700, 16.7);
    expect(q.retry()).toBe(false);
  });

  it("falls back to the sharpest level when the saved one makes no sense", () => {
    expect(new Quality(NaN).level).toBe(0);
    expect(new Quality(99).level).toBe(0);
  });
});
