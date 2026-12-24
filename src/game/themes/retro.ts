import { dither, pixelScore, pixels } from "../pixel";
import { GROUND_H, GROUND_Y, PILLAR_W, W, hash, mulberry, wrap, type PillarView, type Theme, type View } from "../common";

// ─────────── "Retro arcade": an original 8-bit look with a pixel fly and castle towers ───────────
// Everything here is laid out on a grid of 2×2 unit cells, painted small and enlarged with hard edges.

type Ctx = CanvasRenderingContext2D;

const OUT = "#1b1020";
const P = 2; // units per cell
const SKY = ["#140f3c", "#1f1850", "#2f2270", "#472a8a", "#6a3596", "#92409c", "#bd4c98", "#e2607f", "#f8815f", "#ffa95f", "#ffd07a"];
const LOOP = 360; // cells in one round of the scenery
// [base, light, dark, deep shade, banner, banner light]
const STONES = [
  ["#8f8aa8", "#c3bedd", "#67628a", "#474263", "#c8324a", "#ff6a6a"],
  ["#c9a46a", "#f0d498", "#97763f", "#6b4f28", "#2f6fb8", "#66b2f0"],
  ["#6fa8a0", "#a9dcd2", "#46766f", "#2d524e", "#d0852a", "#ffc45a"],
  ["#c98a9a", "#f2c0cc", "#935263", "#663546", "#5a3fae", "#9a80ee"],
];
const { cell, blob, inked } = pixels(P, OUT);

/** Crenellated castle tower. tipY is the battlement edge, baseY the buried end. */
function towerPoints(x: number, tipY: number, baseY: number): number[][] {
  const d = baseY > tipY ? 1 : -1;
  const xs = x - 4;
  const y = (o: number) => tipY + d * o;
  const pts: number[][] = [];
  for (const mx of [0, 20, 40, 60]) {
    pts.push([xs + mx, y(0)], [xs + mx + 12, y(0)]);
    if (mx < 60) pts.push([xs + mx + 12, y(8)], [xs + mx + 20, y(8)]);
  }
  pts.push([xs + 72, y(22)], [x + PILLAR_W, y(22)], [x + PILLAR_W, baseY], [x, baseY], [x, y(22)], [xs, y(22)]);
  return pts;
}

// ───────────── scenery, painted once ─────────────
const SKY_W = W / P + 10;
const SKY_H = GROUND_Y / P + 6;

function paintSky(c: Ctx) {
  for (let y = 0; y < SKY_H; y++) {
    const at = Math.min(SKY.length - 1.001, (y / SKY_H) * (SKY.length - 1));
    const i = Math.floor(at);
    cell(c, 0, y, SKY_W, 1, SKY[i]);
    for (let x = 0; x < SKY_W; x++) if (at - i > dither(x, y)) cell(c, x, y, 1, 1, SKY[i + 1]);
  }
  const r = mulberry(5);
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(r() * SKY_W);
    const y = Math.floor(r() * r() * 120);
    cell(c, x, y, 1, 1, i % 3 ? "#b8a8f0" : "#fff6d0");
    if (i % 9 === 0) {
      cell(c, x, y, 2, 2, "#8f7fd8");
      cell(c, x, y, 1, 1, "#ffffff");
    }
  }
  // big setting sun, cut by the stripes every arcade sun has
  const sx = 142;
  const sy = 188;
  const R = 33;
  for (let j = -R - 22; j <= R + 22; j++) {
    for (let i = -R - 22; i <= R + 22; i++) {
      const d = Math.sqrt(i * i + j * j);
      const x = sx + i;
      const y = sy + j;
      if (x < 0 || x >= SKY_W || y >= SKY_H) continue;
      if (d > R) {
        if (1 - (d - R) / 22 > dither(x, y) * 1.15) cell(c, x, y, 1, 1, "rgba(255,206,130,0.3)");
        continue;
      }
      const k = (j + R) / (2 * R);
      if (j > 2 && (j - 3) % 7 < 1 + Math.floor((j - 3) / 9)) continue;
      const at = k * 4 + (dither(x, y) - 0.5);
      cell(c, x, y, 1, 1, ["#fffbd0", "#fff0a0", "#ffd86a", "#ffb05a", "#ff7f66"][Math.max(0, Math.min(4, Math.round(at)))]);
    }
  }
}

function pyramid(c: Ctx, cx: number, base: number, h: number, left: string, right: string, line: string) {
  for (let r = 0; r < h; r++) {
    const y = base - h + r;
    const half = Math.round(r * 1.25) + 1;
    cell(c, cx - half, y, half, 1, left);
    cell(c, cx, y, half, 1, right);
    if (r % 4 === 3) {
      // courses of stone, broken up so they do not look ruled
      for (let x = -half + 1; x < half; x++) if (hash(x * 13 + r * 71 + cx) % 5 > 1) cell(c, cx + x, y, 1, 1, line);
    }
    // the lit side fades into shade around the ridge
    if (dither(cx, y) > 0.5) cell(c, cx - 1, y, 1, 1, right);
  }
}
function palm(c: Ctx, x: number, base: number, h: number, col: string) {
  for (let i = 0; i < h; i++) cell(c, x + Math.round(Math.sin(i / 7) * 1.4), base - i, 2, 1, col);
  const top = base - h;
  const fx = x + Math.round(Math.sin(h / 7) * 1.4);
  for (const [dx, drop] of [
    [-1, 0.55],
    [1, 0.55],
    [-1, 0.16],
    [1, 0.16],
  ]) {
    for (let i = 0; i < 9; i++) cell(c, fx + (dx > 0 ? 1 : 0) + dx * i, top - 2 + Math.round(i * i * drop * 0.16) - Math.round((9 - i) * 0.12), 2, i > 6 ? 1 : 2, col);
  }
  cell(c, fx, top - 4, 2, 4, col);
}

const DESERT_H = 84;
function paintDesert(c: Ctx) {
  const base = DESERT_H - 14;
  pyramid(c, 62, base, 62, "#7c3f7c", "#d9708a", "#a65384");
  pyramid(c, 128, base, 40, "#74397a", "#c9658a", "#9a4c80");
  pyramid(c, 158, base, 24, "#6d3576", "#b95b86", "#8f477c");
  pyramid(c, 262, base, 50, "#7c3f7c", "#d9708a", "#a65384");
  pyramid(c, 306, base, 28, "#6d3576", "#b95b86", "#8f477c");
  for (let x = 0; x < LOOP; x++) {
    const u = (x / LOOP) * Math.PI * 2;
    const y = Math.round(base - 3 + Math.sin(u * 3 + 1) * 3 + Math.sin(u * 5) * 2);
    cell(c, x, y, 1, DESERT_H - y, "#5d2c6c");
    cell(c, x, y, 1, 1, "#b0587f");
    if (x % 2) cell(c, x, y + 1, 1, 1, "#84407a");
  }
  for (const [x, h] of [
    [18, 26],
    [27, 19],
    [196, 28],
    [207, 20],
    [338, 23],
  ])
    palm(c, x, base + 2, h, "#40205a");
}

/** Crescent opening upwards on a short stem; (x, y) is the top of the stem. */
function crescent(c: Ctx, x: number, y: number, col: string) {
  cell(c, x, y, 1, 3, col);
  cell(c, x - 1, y - 1, 3, 1, col);
  for (const dx of [-3, 2]) cell(c, x + dx, y - 4, 1, 2, col);
  for (const dx of [-2, 1]) cell(c, x + dx, y - 2, 2, 1, col);
}

function dome(c: Ctx, x: number, base: number, r: number, col: string, lit: string) {
  for (let j = 0; j <= r; j++) {
    const half = Math.round(Math.sqrt(r * r - j * j));
    cell(c, x - half, base - j, half * 2 + 1, 1, col);
    cell(c, x + half - 1, base - j, 2, 1, lit);
  }
  crescent(c, x, base - r - 3, lit);
}
function minaret(c: Ctx, x: number, base: number, h: number, col: string, lit: string) {
  cell(c, x - 2, base - h, 5, h, col);
  cell(c, x + 2, base - h, 1, h, lit);
  for (const k of [0.45, 0.75, 1]) {
    cell(c, x - 4, base - Math.round(h * k), 9, 2, col);
    cell(c, x + 4, base - Math.round(h * k), 1, 2, lit);
  }
  for (let j = 0; j < 7; j++) cell(c, x - 2 + Math.floor(j / 2), base - h - 1 - j, 5 - Math.floor(j / 2) * 2, 1, col);
  crescent(c, x, base - h - 9, lit);
}

/** One row of houses. `near` adds windows, roof clutter and the warm edge facing the sun. */
function paintCity(c: Ctx, h: number, near: boolean) {
  const r = mulberry(near ? 5 : 19);
  const col = near ? "#231543" : "#472262";
  const lit = near ? "#7a3f8c" : "#8a4682";
  if (!near) {
    minaret(c, 44, h, 58, col, lit);
    dome(c, 66, h - 24, 11, col, lit);
    minaret(c, 88, h, 50, col, lit);
    minaret(c, 214, h, 64, col, lit);
    dome(c, 240, h - 22, 14, col, lit);
    dome(c, 318, h - 20, 9, col, lit);
    minaret(c, 334, h, 48, col, lit);
  }
  let x = 0;
  while (x < LOOP) {
    const w = Math.min(13 + Math.floor(r() * 14), LOOP - x);
    const top = h - (near ? 18 + Math.floor(r() * 38) : 14 + Math.floor(r() * 18));
    cell(c, x, top, w, h - top, col);
    cell(c, x, top, w, 1, near ? "#4a2c6c" : lit);
    cell(c, x + w - 1, top, 1, h - top, lit);
    if (near && w > 9) {
      cell(c, x, top, 1, h - top, "#150b2c");
      const roof = Math.floor(r() * 4);
      if (roof === 0) {
        cell(c, x + 3, top - 5, 6, 4, "#39265e"); // water tank
        cell(c, x + 8, top - 5, 1, 4, lit);
        cell(c, x + 3, top - 1, 1, 1, col);
        cell(c, x + 8, top - 1, 1, 1, col);
      } else if (roof === 1) {
        cell(c, x + 5, top - 7, 1, 7, col); // aerial
        for (let k = 1; k < 5; k++) {
          cell(c, x + 5 - k, top - 7 - k, 1, 1, col);
          cell(c, x + 5 + k, top - 7 - k, 1, 1, col);
        }
      } else if (roof === 2) {
        cell(c, x + w - 8, top - 2, 1, 2, col); // dish
        cell(c, x + w - 9, top - 5, 2, 3, "#8c74b4");
        cell(c, x + w - 7, top - 4, 1, 2, "#b9a4dc");
      }
      for (let wy = top + 4; wy < h - 3; wy += 6) {
        for (let wx = x + 3; wx < x + w - 3; wx += 5) {
          const k = r();
          if (k < 0.42) {
            cell(c, wx, wy, 2, 3, k < 0.06 ? "#7fe0f0" : k < 0.2 ? "#ffb45a" : "#ffe08a");
            cell(c, wx, wy + 2, 2, 1, k < 0.06 ? "#3f8fb8" : "#e07a3c");
          } else cell(c, wx, wy, 2, 3, "#120926");
        }
      }
    }
    x += w;
  }
}

const CLOUDS = [
  ["....#####.......", "..#########..##.", ".##############.", "################", ".++++++++++++++."],
  ["......####....", "..#########...", "##############", ".++++++++++++."],
  ["...######...........", ".##########..####...", "####################", "####################", ".++++++++++++++++++."],
];
function paintCloud(c: Ctx, rows: string[]) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === ".") continue;
      const top = !rows[y - 1] || (rows[y - 1][x] ?? ".") === ".";
      cell(c, x * 2, y * 2, 2, 2, row[x] === "+" ? "#c86aa8" : "#f7b3d2");
      if (row[x] === "#" && top) cell(c, x * 2, y * 2, 2, 1, "#fff0f6");
    }
  });
}

const SOIL_LOOP = 96; // cells
const SOIL_H = GROUND_H / P + 6;
function paintSoil(c: Ctx) {
  cell(c, 0, 0, SOIL_LOOP, SOIL_H, "#5a2f1c");
  for (let row = 0, y = 7; y < SOIL_H; row++, y += 8) {
    for (let i = 0; i < SOIL_LOOP / 16 + 1; i++) {
      const x = i * 16 - (row % 2) * 8;
      const tone = ["#c98544", "#bd7a3c", "#d29150", "#b87236"][hash(((i % 6) + row * 7) * 31) % 4];
      const x0 = Math.max(0, x);
      const x1 = Math.min(SOIL_LOOP, x + 15);
      cell(c, x0, y, x1 - x0, 7, tone);
      cell(c, x0, y, x1 - x0, 1, "#eeb878");
      cell(c, x0, y + 6, x1 - x0, 1, "#8a4f28");
      if (x >= 0) cell(c, x, y, 1, 6, "#e4a765");
      for (let k = 0; k < 5; k++) {
        const s = hash((i % 6) * 97 + row * 13 + k * 7);
        const px = x + 2 + (s % 12);
        if (px >= 0 && px < SOIL_LOOP) cell(c, px, y + 2 + ((s >> 5) % 4), 1, 1, s & 1024 ? "#9a5c2e" : "#dba062");
      }
    }
  }
  // each lower row of bricks sinks further into the dark
  for (let y = 0; y < SOIL_H; y++) for (let x = 0; x < SOIL_LOOP; x++) if ((y / SOIL_H) * 0.85 - 0.16 > dither(x, y)) cell(c, x, y, 1, 1, "rgba(60,24,40,0.34)");
  // sandy path with tufts of dry grass
  cell(c, 0, 0, SOIL_LOOP, 5, "#f2c069");
  cell(c, 0, 0, SOIL_LOOP, 1, "#fff0b4");
  cell(c, 0, 4, SOIL_LOOP, 1, "#c98a3e");
  cell(c, 0, 5, SOIL_LOOP, 2, "#6b3b1c");
  for (let x = 0; x < SOIL_LOOP; x++) {
    const s = hash(x * 17 + 5);
    if (s % 3 === 0) cell(c, x, 2 + (s % 2), 1, 1, s & 64 ? "#ffe09a" : "#d99c4c");
    if (s % 4 === 0) cell(c, x, 5, 1, 1, "#c98a3e");
  }
}

// ───────────── towers ─────────────
const TW = 38; // cells: 36 for the battlements and one of outline on each side
const TOWER_H = 246; // longer than any tower on screen
/** One tower, tip at the top (or at the bottom when it hangs). Light always comes from the upper left. */
function paintTower(c: Ctx, stone: string[], look: number, hangs: boolean) {
  const [base, light, dark, deep, flag, flagLight] = stone;
  /** Cells measured from the tip; `h` cells long. */
  const at = (x: number, o: number, w: number, h: number, col: string) => cell(c, x, hangs ? TOWER_H - o - h : o, w, h, col);
  const cap = [1, 11, 21, 31];
  for (const x of cap) at(x - 1, 0, 8, 6, OUT);
  at(0, 4, TW, 9, OUT);
  at(2, 11, TW - 4, TOWER_H - 11, OUT);

  // body: rounded by shading, bricks with their own tone
  const row = 6;
  for (let o = 12, n = 0; o < TOWER_H; o += row, n++) {
    for (let x = 3; x < 35; ) {
      const w = Math.min(x === 3 && n % 2 ? 4 : 8, 35 - x);
      const s = hash(x * 131 + n * 17 + look * 977);
      at(x, o, w, row, s % 5 === 0 ? dark : base);
      const up = hangs ? o + row - 1 : o;
      const down = hangs ? o : o + row - 1;
      at(x, up, w, 1, light);
      at(x, down, w, 1, deep);
      at(x + w - 1, o, 1, row, deep);
      if (s % 7 === 1) at(x + 2, o + 2, 2, 1, dark);
      if (s % 11 === 2) at(x + 3, o + 3, 1, 1, light);
      x += w;
    }
  }
  for (let o = 12; o < TOWER_H; o++) {
    for (let i = 0; i < 12; i++) if (0.92 - i / 12 > dither(i, o)) at(34 - i, o, 1, 1, "rgba(30,12,48,0.42)");
    for (let i = 0; i < 4; i++) if (0.8 - i / 4 > dither(i, o)) at(3 + i, o, 1, 1, "rgba(255,240,220,0.4)");
  }
  at(3, 11, 32, 2, "rgba(20,8,36,0.55)"); // shadow under the battlements

  // battlements
  for (const x of cap) {
    at(x, 1, 6, 5, base);
    at(x, 1, 1, 5, light);
    at(x + 5, 1, 1, 5, dark);
    at(x, hangs ? 5 : 1, 6, 1, light);
  }
  at(1, 5, 36, 6, base);
  at(1, hangs ? 10 : 5, 36, 1, light);
  at(1, hangs ? 5 : 10, 36, 1, deep);
  for (let x = 4 + (look % 2) * 3; x < 36; x += 9) at(x, 6, 1, 4, dark);
  at(35, 6, 2, 4, dark);

  // a window, a banner and some ivy, placed by the look of this tower
  for (let o = 44 + (look % 3) * 10; o < TOWER_H - 14; o += 46) {
    at(16, o - 1, 6, 11, deep);
    at(17, o, 4, 9, "#2a1226");
    at(18, o + 1, 2, 7, "#ffcf6a");
    at(18, o + 3, 2, 2, "#fff2b8");
  }
  if (look % 2 === 0) {
    const o = 14;
    for (let i = 0; i < 22; i++) {
      const cut = i > 17 ? i - 17 : 0;
      const y = hangs ? 38 - i : o + i; // banners hang down whichever way the tower points
      const draw = (x: number, w: number, col: string) => at(x, y, w, 1, col);
      draw(13, 12, OUT);
      draw(14, 5 - cut, flag);
      draw(19 + cut, 5 - cut, flag);
      if (cut < 5) draw(14, 1, flagLight);
      if (i === 0) draw(12, 14, "#ffd98a");
    }
    const m = hangs ? 27 : 20; // diamond
    for (let i = 0; i < 8; i++) {
      const half = i < 4 ? i + 1 : 8 - i;
      at(19 - half, m + i, half * 2, 1, i < 4 ? "#ffe9a8" : "#e8b860");
    }
    at(18, m + 3, 2, 2, flag);
  }
  for (let i = 0; i < 5; i++) {
    const s = hash(look * 53 + i * 19);
    if (look % 3 === 0) continue;
    const x = 3 + (s % 7) + (i > 2 ? 21 : 0);
    const len = 4 + ((s >> 4) % 11);
    for (let k = 0; k < len; k++) {
      const o = 11 + k;
      at(x + ((k >> 1) % 2), o, 2, 1, k % 3 ? "#3f8a4c" : "#6fc05a");
      if (k % 4 === 1) at(x + 2, o, 1, 1, "#8fdc6a");
    }
  }
}

/** Pixel flame, three frames. */
function paintFlame(c: Ctx, f: number) {
  cell(c, 3, 12, 4, 2, "#3a2030");
  cell(c, 4, 14, 2, 5, "#5a3420");
  const sway = [0, 1, -1][f];
  blob(c, 5, 8.5, 3.4, 4, "#ff6a2a");
  cell(c, 4 + sway, 2 + (f === 1 ? 1 : 0), 2, 4, "#ff6a2a");
  blob(c, 5, 9.4, 2.3, 2.8, "#ffb23a");
  cell(c, 4 + (f === 2 ? 1 : 0), 5, 1, 3, "#ffb23a");
  blob(c, 5, 10, 1.3, 1.7, "#fff3b0");
}

function paintFly(c: Ctx, up: boolean, step: number) {
  c.translate(11 * P, 11 * P);
  const wing = (x: number, y: number, rx: number, ry: number, col: string, edge: string) => {
    inked(c, x, y, rx, ry, col);
    blob(c, x - 0.6, y + 0.4, rx * 0.62, Math.max(0.6, ry * 0.45), edge);
  };
  if (up) wing(-2.5, -6, 5, 1.8, "#8fa8d4", "#7a92c4");
  else wing(-6.5, -3, 5, 1.6, "#8fa8d4", "#7a92c4");
  for (const lx of [-4, -1, 2]) {
    const l = lx === -1 ? step : 1 - step;
    cell(c, lx, 3, 1, 3 + l, OUT);
    cell(c, lx - 1, 6 + l, 2, 1, OUT);
  }
  // abdomen, thorax, head
  inked(c, -5.5, 1.5, 5.2, 3.8, "#4a4a62");
  for (const i of [-9, -7, -5]) cell(c, i, 0, 1, 4, "#77778f");
  cell(c, -9, -1, 5, 1, "#8d8da6");
  cell(c, -8, 4, 6, 1, "#33334a");
  inked(c, 0, 0, 4.6, 3.8, "#3b3b50");
  for (const i of [-2, 0, 2]) cell(c, i, -3, 1, 3, "#a4a4bc");
  cell(c, -3, 2, 6, 1, "#27273a");
  inked(c, 5.5, 0.5, 3.6, 3.4, "#2c2c3e");
  inked(c, 6.8, -1, 2.4, 2.6, "#ff3b3b");
  cell(c, 5, 0, 3, 1, "#c01830");
  cell(c, 5, 1, 4, 1, "#8a0c22");
  cell(c, 7, -3, 2, 1, "#ff8a72");
  cell(c, 7, -2, 1, 1, "#ffffff");
  cell(c, 9, 2, 1, 1, "#a87a4a");
  cell(c, 10, 3, 1, 1, "#7a5636");
  cell(c, 8, -5, 1, 2, OUT);
  cell(c, 9, -6, 2, 1, OUT);
  if (up) wing(-3, -7.5, 5.6, 2, "#dcebff", "#b9d2f6");
  else wing(-7, -4.5, 5.4, 1.8, "#dcebff", "#b9d2f6");
  cell(c, up ? -6 : -10, up ? -9 : -6, 4, 1, "#ffffff");
}

export function createRetroTheme(): Theme {
  const r = mulberry(8);
  const stars = Array.from({ length: 10 }, () => ({ x: Math.floor((r() * W) / P) * P, y: Math.floor((r() * 190) / P) * P, ph: r() * 90 }));
  const clouds = [
    { x: 30, y: 146, sp: 0.05 },
    { x: 200, y: 226, sp: 0.035 },
    { x: 330, y: 84, sp: 0.065 },
  ];

  const flame = (v: View, x: number, y: number, seed: number) => {
    const f = [0, 1, 0, 2][Math.floor(v.t / 7 + seed) % 4];
    v.c.globalCompositeOperation = "lighter";
    v.art.glow(v.c, "255,150,60", x, y + 14, 30 + f * 2, 0.5);
    v.c.globalCompositeOperation = "source-over";
    v.art.stamp(v.c, `flame|${f}`, x - 10, y - 2, 20, 40, (g) => paintFlame(g, f), P);
  };

  return {
    id: "retro",
    label: "قلعة البيكسل",
    blurb: "أبراج حجر ومشاعل 8-بت",
    title: ["قلعة", "البيكسل"],
    subtitle: "على أصولها... 8 بت",
    overTitle: "خلصت اللعبة!",
    trail: "255,255,255",
    zenith: "16,11,50",
    death: ["255,255,255", "255,90,90", "255,220,90", "140,220,255"],
    additive: false,
    ui: {
      t0: "#fff6a8",
      t1: "#ff7ad0",
      stroke: "#1b1020",
      glow: "rgba(255,120,220,0.6)",
      p0: "#241a52",
      p1: "#120c30",
      border: "#ffffff",
      band: false,
    },

    background(v: View) {
      const { c, art } = v;
      art.stamp(c, "sky", -10, -10, SKY_W * P, SKY_H * P, paintSky, P);
      for (const s of stars) {
        const k = (v.t + s.ph) % 90;
        if (k > 26) continue;
        c.fillStyle = "#ffffff";
        c.fillRect(s.x, s.y, P, P);
        if (k > 7 && k < 19) c.fillRect(s.x, s.y, P * 2, P * 2);
      }
      art.strip(c, "desert", v.bg * 0.06, GROUND_Y - DESERT_H * P - 38, LOOP * P, DESERT_H * P, paintDesert, P);
      clouds.forEach((cl, i) => {
        const x = wrap(cl.x - v.bg * 0.1 - v.t * cl.sp, W + 200) - 100;
        art.stamp(c, `cloud|${i}`, x, cl.y, CLOUDS[i][0].length * 2 * P, CLOUDS[i].length * 2 * P, (g) => paintCloud(g, CLOUDS[i]), P);
      });
      const farH = 78;
      art.strip(c, "city-far", v.bg * 0.16, GROUND_Y - farH * P + 2, LOOP * P, farH * P, (g) => paintCity(g, farH, false), P);
      const nearH = 68;
      art.strip(c, "city", v.bg * 0.32, GROUND_Y - nearH * P + 2, LOOP * P, nearH * P, (g) => paintCity(g, nearH, true), P);
    },

    pillar(v: View, p: PillarView) {
      const { c, art } = v;
      const pal = p.pal % STONES.length;
      const low = p.gapY + p.gap / 2;
      const high = p.gapY - p.gap / 2;
      const look = p.id % 6;
      const other = (p.id * 5 + 2) % 6;
      const x = p.x - 6;
      art.stamp(c, `tower|${pal}|${look}`, x, low - 2, TW * P, TOWER_H * P, (g) => paintTower(g, STONES[pal], look, false), P);
      art.stamp(c, `hang|${pal}|${other}`, x, high + 2 - TOWER_H * P, TW * P, TOWER_H * P, (g) => paintTower(g, STONES[pal], other, true), P);
      if (look % 2) flame(v, p.x + PILLAR_W / 2, low + 30, p.id);
      if (other % 2) flame(v, p.x + PILLAR_W / 2, high - 66, p.id + 2);
    },

    ground(v: View) {
      v.art.strip(v.c, "soil", v.bg, GROUND_Y, SOIL_LOOP * P, SOIL_H * P, paintSoil, P);
    },

    character(v: View, x: number, y: number, _rot: number, phase: number, dead: boolean) {
      const { c, art } = v;
      const up = !dead && Math.floor(phase / 3) % 2 === 0;
      const step = dead ? 0 : Math.floor(v.t / 6) % 2;
      c.save();
      c.translate(Math.round(x * art.px) / art.px, Math.round(y * art.px) / art.px);
      if (dead) c.scale(1, -1);
      art.stamp(c, `fly|${up}|${step}`, -22, -22, 46, 40, (g) => paintFly(g, up, step), P);
      c.restore();
    },

    hit(p: PillarView) {
      return {
        bottom: towerPoints(p.x, p.gapY + p.gap / 2, GROUND_Y + 4),
        top: towerPoints(p.x, p.gapY - p.gap / 2, -6),
      };
    },

    score(v: View, score: number, pop: number) {
      const colors = ["#ffffff", "#fffbe6", "#fff2bc", "#ffe58e", "#ffd66a", "#ffc75a", "#ffb84a", "#ffa63e"];
      pixelScore(v, score, pop, { P, ink: OUT, dot: 2, edge: 3, color: (row) => colors[row], side: "#a04a7c" });
    },
  };
}
