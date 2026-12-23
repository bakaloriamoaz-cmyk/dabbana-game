import { describe, expect, it } from "vitest";
import { circleHitsPoly, gapAt, speedAt } from "./rules";

describe("difficulty curve", () => {
  it("gets faster and tighter with the score", () => {
    for (let score = 0; score < 100; score++) {
      expect(speedAt(score + 1)).toBeGreaterThanOrEqual(speedAt(score));
      expect(gapAt(score + 1)).toBeLessThanOrEqual(gapAt(score));
    }
    expect(speedAt(10)).toBeGreaterThan(speedAt(0));
    expect(gapAt(10)).toBeLessThan(gapAt(0));
  });

  it("stops at a playable limit", () => {
    expect(speedAt(10_000)).toBe(3.6);
    expect(gapAt(10_000)).toBe(132);
  });
});

describe("circleHitsPoly", () => {
  const square = [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ];

  it("hits when the centre is inside", () => {
    expect(circleHitsPoly(50, 50, 1, square)).toBe(true);
  });

  it("hits when only the rim crosses an edge or a corner", () => {
    expect(circleHitsPoly(-5, 50, 6, square)).toBe(true);
    expect(circleHitsPoly(-3, -3, 5, square)).toBe(true);
  });

  it("misses when the circle stays clear", () => {
    expect(circleHitsPoly(-5, 50, 4, square)).toBe(false);
    expect(circleHitsPoly(-5, -5, 6, square)).toBe(false); // near the corner, but not touching it
  });

  it("misses inside the notch of a concave shape", () => {
    const u = [
      [0, 0],
      [30, 0],
      [30, 70],
      [70, 70],
      [70, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ];
    expect(circleHitsPoly(50, 30, 10, u)).toBe(false);
    expect(circleHitsPoly(50, 65, 10, u)).toBe(true);
  });
});
