import type { Art, TextStyle } from "./art";

// Shared constants, types and tiny canvas helpers used by the engine and all visual themes.

export const W = 360;
export const H = 640;
export const GROUND_H = 88;
export const GROUND_Y = H - GROUND_H;
export const PILLAR_W = 64;
export const LOOP = 720; // width of a seamlessly repeating background tile

export type ThemeId = "classic" | "bird" | "palestine" | "cairo" | "moth" | "retro" | "hokage" | "cartoon" | "berlin" | "madrid";

/** Read-only snapshot of the game handed to the themes when drawing. */
export interface View {
  c: CanvasRenderingContext2D;
  art: Art; // ready-made drawings, see art.ts
  t: number; // ticks (always running)
  bg: number; // world scroll distance
  flyX: number;
  flyY: number;
  vy: number;
  top: number; // how far up the screen reaches: 0, or above it (negative) on a tall phone
  run: number; // goes up with every new try, for styles that look a bit different each time
}

export interface PillarView {
  id: number;
  x: number;
  gapY: number;
  gap: number;
  pal: number;
}

export interface ThemeUI {
  t0: string; // title gradient top
  t1: string; // title gradient bottom
  stroke: string; // outline colour for big text
  glow: string;
  p0: string; // result panel gradient
  p1: string;
  border: string;
  band: boolean; // tent-cloth band on the result panel
  /** Lettering of the big words, for a style that does not want them all alike. */
  heads?: Record<"ready" | "over" | "pause", TextStyle>;
}

export type IconName = "pause" | "play" | "sound" | "mute" | "next" | "prev";
export interface Result {
  title: string;
  score: number;
  best: number;
  newBest: boolean;
  tier: number; // medal: 0 to 3, or -1 for none
  next: string; // which medal comes next, and at how many points
}
/** Buttons and panels, for a style that does not use the glossy ones of the engine. All sizes are in game units. */
export interface Controls {
  button(v: View, x: number, y: number, w: number, h: number, label: string, primary: boolean, hover: boolean): void;
  icon(v: View, cx: number, cy: number, name: IconName, hover: boolean): void;
  /** The name of the style, with a row of dots that shows which one of `count` it is. */
  picker(v: View, x: number, y: number, w: number, h: number, label: string, index: number, count: number, hover: boolean): void;
  /** The result, w wide from (x, y); `y + bottom` is where the buttons start. */
  result(v: View, x: number, y: number, w: number, bottom: number, r: Result): void;
  /** Shows, around (x, y), that a tap makes the bird fly. */
  tap(v: View, x: number, y: number): void;
  /** Two lines about the keys, on the ground at height y. */
  help(v: View, y: number, lines: [string, string]): void;
}

export interface Theme {
  id: ThemeId;
  label: string;
  blurb: string;
  /** Override the default pillar width (default: PILLAR_W = 64). */
  pillarWidth?: number;
  title: [string, string];
  subtitle: string;
  overTitle: string;
  /** If present, one is picked at random after each crash (instead of overTitle). */
  overTitles?: string[];
  /** Optional per-theme wording for buttons / prompts. */
  strings?: {
    play?: string;
    retry?: string;
    menu?: string;
    ready?: string;
    readyHint?: string;
    best?: string;
  };
  /** Draws the title on the menu with its middle at height y, instead of `title` in plain letters. */
  logo?(v: View, y: number): void;
  controls?: Controls;
  /** No sparks and no feathers, as in the first games of this kind. */
  plain?: boolean;
  trail: string; // "r,g,b"
  /** "r,g,b" of the sky high above the picture, seen on tall screens. */
  zenith: string | ((v: View) => string);
  death: string[]; // "r,g,b" list for the crash burst
  additive: boolean; // use additive blending for sparkles
  ui: ThemeUI;
  background(v: View): void;
  pillar(v: View, p: PillarView): void;
  ground(v: View): void;
  character(v: View, x: number, y: number, rot: number, phase: number, dead: boolean): void;
  hit(p: PillarView): { bottom: number[][]; top: number[][] };
  score?(v: View, score: number, pop: number): void;
}

export function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(n: number) {
  n = (n ^ 61) ^ (n >>> 16);
  n = (n + (n << 3)) | 0;
  n ^= n >>> 4;
  n = Math.imul(n, 0x27d4eb2d);
  n ^= n >>> 15;
  return n >>> 0;
}

export const wrap = (v: number, m: number) => ((v % m) + m) % m;

export const hillY = (wx: number, base: number, amp: number, seed: number) => {
  const u = (wx / LOOP) * Math.PI * 2;
  return base + Math.sin(u + seed) * amp + Math.sin(3 * u + seed * 2) * amp * 0.45 + Math.sin(5 * u + seed * 3) * amp * 0.2;
};

export function poly(c: CanvasRenderingContext2D, pts: number[][]) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
}

/** Closed smooth outline through the midpoints of the polygon edges (organic cartoon shapes). */
export function smoothPoly(c: CanvasRenderingContext2D, pts: number[][]) {
  const n = pts.length;
  c.beginPath();
  c.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  c.closePath();
}

export function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export function diamond(c: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  poly(c, [
    [cx, cy - r],
    [cx + r, cy],
    [cx, cy + r],
    [cx - r, cy],
  ]);
}

/** Eight-pointed star (two overlapping squares), a classic Islamic-art motif. */
export function star8(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot = 0) {
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const rad = i % 2 ? r * 0.62 : r;
    const a = rot + (i * Math.PI) / 8;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i) c.lineTo(px, py);
    else c.moveTo(px, py);
  }
  c.closePath();
}

export function drawHills(
  c: CanvasRenderingContext2D,
  offset: number,
  base: number,
  amp: number,
  color: string,
  seed: number,
) {
  const off = wrap(offset, LOOP);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-10, GROUND_Y + 4);
  for (let x = -10; x <= W + 10; x += 5) c.lineTo(x, hillY(x + off, base, amp, seed));
  c.lineTo(W + 10, GROUND_Y + 4);
  c.closePath();
  c.fill();
}

/** Apartment block with a water tank and a dish on the roof (bottom obstacle outline). */
export function buildingPoints(x: number, tipY: number, baseY: number): number[][] {
  const w = PILLAR_W;
  const roof = tipY + 16;
  return [
    [x, baseY],
    [x, roof],
    [x + 0.12 * w, roof],
    [x + 0.12 * w, tipY],
    [x + 0.5 * w, tipY],
    [x + 0.5 * w, roof],
    [x + 0.62 * w, roof],
    [x + 0.62 * w, tipY + 7],
    [x + 0.88 * w, tipY + 7],
    [x + 0.88 * w, roof],
    [x + w, roof],
    [x + w, baseY],
  ];
}

/** Colour helper: "r,g,b" + alpha -> rgba string. */
export const rgba = (rgb: string, a: number) => `rgba(${rgb},${a})`;
