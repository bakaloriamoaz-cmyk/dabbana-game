import birdUrl from "../../assets/palestine/bird.png";
import cityUrl from "../../assets/palestine/city.png";
import hillsUrl from "../../assets/palestine/hills.png";
import nearUrl from "../../assets/palestine/near.png";
import pipesUrl from "../../assets/palestine/pipes.png";
import { picture } from "../art";
import { GROUND_H, GROUND_Y, W, mulberry, wrap, type PillarView, type Theme, type View } from "../common";
import { dither, pixelScore, pixels } from "../pixel";

// ─────────── "Bird of Palestine": the Palestine sunbird, the national bird, over Jerusalem ───────────
// Pixel art. The pipes are columns of Jerusalem stone with glazed tiles, as on the walls of its old city.

type Ctx = CanvasRenderingContext2D;

const INK = "#0d0d0f";
const RED = "#d31f2b";
const GREEN = "#14803f";
const CREAM = "#f1e7d5";

// ───────────── pipes ─────────────
const P = 1.5; // units per cell
const { cell } = pixels(P, INK);

/**
 * pipes.png: four paints side by side, each a column of Jerusalem stone in cells. Rows 0…80 are the gilded
 * capital and the first stones; rows 81…151 (a tile belt, a window, coloured and plain stone) repeat.
 */
const COL = { w: 59, cap: 81, belt: 16, shaft: 71 };
const Q = 1.12; // units per cell
const PIPE_W = COL.w * Q;
const PIPE_H = COL.cap + COL.shaft * 5; // longer than any pipe on screen

function paintPipe(c: Ctx, img: HTMLImageElement, pal: number, hangs: boolean) {
  const { w, cap, belt, shaft } = COL;
  /** Rows of the picture, copied to row `y`. */
  const rows = (from: number, n: number, y: number) => c.drawImage(img, pal * w, from, w, n, 0, y * Q, w * Q, n * Q);
  c.imageSmoothingEnabled = false;
  if (!hangs) {
    rows(0, cap, 0);
    for (let y = cap; y < PIPE_H; y += shaft) rows(cap, shaft, y);
    return;
  }
  // the capital is turned over, the windows above it stay upright
  for (let y = PIPE_H - cap - shaft; y >= 0; y -= shaft) {
    rows(cap + belt, shaft - belt, y);
    rows(cap, belt, y + shaft - belt);
  }
  c.save();
  c.translate(0, PIPE_H * Q);
  c.scale(1, -1);
  rows(0, cap, 0);
  c.restore();
}

/** Outline of the column, in cells from the side and from the open end. */
const EDGE = [
  [10, 41],
  [8, 41],
  [8, 39],
  [7, 38],
  [7, 15],
  [4, 11],
  [1, 7],
  [0, 5],
  [0, 1],
  [1, 0],
];
function pipePoints(x: number, tipY: number, baseY: number): number[][] {
  const d = baseY > tipY ? Q : -Q;
  const left = EDGE.map(([i, o]) => [x + i * Q, tipY + d * o]);
  const right = EDGE.map(([i, o]) => [x + PIPE_W - i * Q, tipY + d * o]).reverse();
  return [[left[0][0], baseY], ...left, ...right, [right[right.length - 1][0], baseY]];
}

// ───────────── scenery ─────────────
const B = 2.25; // units per cell
const far = pixels(B, INK);
const HILLS = { w: 238, h: 72, speed: 0.045 }; // cells of the pictures
const CITY = { w: 238, h: 110, speed: 0.1 };
const NEAR = { w: 500, h: 78, speed: 0.36 };
const HILLS_Y = 306;
const CITY_Y = GROUND_Y + 2 - CITY.h * B;
const NEAR_Y = GROUND_Y + 5 - NEAR.h * B;
const SKY_W = Math.ceil((W + 20) / B);
const SKY_H = Math.ceil((GROUND_Y + 16) / B);

/** The sky gets lighter towards the hills, in flat bands whose edges are dithered. */
const SKIES = ["#5fc3f5", "#6fcdf9", "#7fd6fd", "#90deff", "#a5e6ff", "#bdeefd", "#d6f5f8"];
const SKY_BAND = 23;
function paintSky(c: Ctx) {
  SKIES.forEach((col, i) => far.cell(c, 0, i * SKY_BAND, SKY_W, i < SKIES.length - 1 ? SKY_BAND : SKY_H, col));
  for (let i = 1; i < SKIES.length; i++) {
    for (let j = -4; j < 4; j++) for (let x = 0; x < SKY_W; x++) if (dither(x, j + 4) < (j + 4.5) / 8 === j < 0) far.cell(c, x, i * SKY_BAND + j, 1, 1, SKIES[j < 0 ? i : i - 1]);
  }
  far.blob(c, 131, 53, 23, 23, "rgba(255,250,214,0.28)");
  far.blob(c, 131, 53, 18, 18, "rgba(255,246,190,0.42)");
  far.blob(c, 131, 53, 13, 13, "#ffe27c");
  far.blob(c, 129, 50, 8, 8, "#fff0ad");
}

const CLOUDS = { w: 210, h: 120, y: 30 };
/** Flat-bottomed clouds built of steps: [x, foot, widths of the rows from the foot up, each starting `in` cells further]. */
const PUFFS: [x: number, y: number, rows: [inset: number, w: number][]][] = [
  [8, 34, [[0, 44], [3, 37], [6, 30], [8, 24], [9, 12], [11, 9]]],
  [30, 30, [[0, 13], [1, 9], [3, 5]]],
  [92, 60, [[0, 46], [4, 38], [7, 32], [10, 26], [12, 20], [14, 13], [16, 8]]],
  [150, 22, [[0, 30], [4, 22], [7, 14], [9, 8]]],
  [66, 96, [[0, 30], [4, 22], [7, 13], [9, 7]]],
  [168, 84, [[0, 34], [3, 28], [6, 20], [8, 13], [10, 7]]],
];
function paintClouds(c: Ctx) {
  for (const [x, y, rows] of PUFFS) {
    const [, w] = rows[0];
    far.cell(c, x + Math.round(w * 0.2), y + 2, Math.round(w * 0.5), 2, "#c3ebfd");
    far.cell(c, x + Math.round(w * 0.3), y + 4, Math.round(w * 0.22), 1, "#b3e6fd");
    rows.forEach(([inset, width], i) => far.cell(c, x + inset, y - i * 2, width, 2, "#fbf5ea"));
    rows.forEach(([inset, width], i) => i < 2 && far.cell(c, x + inset + Math.round(width * 0.55), y - i * 2, Math.round(width * 0.3), 1, "#e4f1f6"));
  }
}

/** The flag in the wind; its cloth hangs a little lower towards the free end. */
const FLAG = { x: 214, w: 27, h: 18, room: 6, frames: 14, y: CITY_Y - 34 };
function paintFlag(c: Ctx, phase: number) {
  const { w, h, room } = FLAG;
  for (let i = 0; i < w; i++) {
    const s = i / w;
    const a = s * 6.4 - phase * Math.PI * 2;
    const y = room / 2 + Math.round(s * 3 + Math.sin(a) * 2.2 * Math.min(1, s * 2.4));
    far.cell(c, i, y, 1, 6, "#26262b");
    far.cell(c, i, y + 6, 1, 6, "#fbf5ea");
    far.cell(c, i, y + 12, 1, 6, "#1a8a4a");
    const red = Math.round((h / 2) * (1 - i / 11)); // triangle at the pole
    if (red > 0) far.cell(c, i, y + h / 2 - red, 1, red * 2, "#e2303b");
    const fold = Math.cos(a);
    if (s > 0.12 && fold > 0.45) far.cell(c, i, y, 1, h, "rgba(20,16,40,0.17)");
    if (s > 0.12 && fold < -0.6) far.cell(c, i, y, 1, h, "rgba(255,255,255,0.15)");
  }
}
function paintPole(c: Ctx) {
  far.cell(c, 0, 1, 2, 54, "#4d4a50");
  far.cell(c, 0, 1, 1, 54, "#77747c");
  far.cell(c, 0, 0, 2, 1, "#e9b33c");
}

/** A paper kite in the colours of the flag, with a tail of bows; `beat` 0…3 waves the tail. */
const KITE = { w: 40, h: 56 };
function paintKite(c: Ctx, beat: number) {
  const mid = 27;
  // the string runs down to a child somewhere behind the houses
  for (let i = 0; i < 26; i++) far.cell(c, mid - 1 - Math.round(i * 0.9 + (i * i) / 60), 14 + i, 1, 1, "rgba(255,255,255,0.75)");
  for (let y = 0; y <= 24; y++) {
    const half = Math.round(y <= 9 ? (y / 9) * 9 : ((24 - y) / 15) * 9);
    far.cell(c, mid - half - 1, y, half * 2 + 3, 1, INK);
    if (y === 0 || y === 24) continue;
    const col = y < 8 ? "#2b2b31" : y < 14 ? "#fbf5ea" : "#1a8a4a";
    far.cell(c, mid - half, y, half * 2 + 1, 1, col);
    const red = 8 - Math.abs(y - 9); // the triangle, from the left edge
    if (red > 0) far.cell(c, mid - half, y, Math.min(red, half * 2 + 1), 1, "#e2303b");
    far.cell(c, mid + Math.round(half * 0.4), y, Math.max(0, Math.round(half * 0.6)), 1, "rgba(20,16,40,0.14)");
  }
  for (let i = 0; i < 26; i++) {
    const x = mid + 3 + Math.round(i * 0.28 + Math.sin(i * 0.42 - (beat * Math.PI) / 2) * Math.min(3, i * 0.3));
    far.cell(c, x, 25 + i, 1, 1, INK);
    if (i % 8 !== 6) continue;
    const bow = ["#e2303b", "#fbf5ea", "#1a8a4a"][(i - 6) / 8];
    far.cell(c, x - 3, 24 + i, 2, 3, bow);
    far.cell(c, x + 2, 24 + i, 2, 3, bow);
    far.cell(c, x - 1, 25 + i, 3, 1, bow);
  }
}

/** Swallows, far away: wings up or down. */
const SWALLOW = [
  ["#.....#", ".#...#.", "..###..", "...#..."],
  ["..###..", ".#.#.#.", "#.....#", "......."],
];
function paintSwallow(c: Ctx, beat: number) {
  SWALLOW[beat].forEach((line, y) => [...line].forEach((ch, x) => ch === "#" && cell(c, x, y, 1, 1, "#3b5a78")));
}
const FLOCK = [
  [0, 0],
  [17, -9],
  [31, 5],
  [48, -4],
];

// ───────────── ground: a course of Jerusalem stone over a woven band ─────────────
const SOIL_LOOP = 240;
const SOIL_H = Math.ceil((GROUND_H + 12) / P);
const BAND = 15; // first row of the woven band
const BAND_H = 29;
const TILE = 40;

/** Colour of one stitch of the band. x: 0…39 inside a tile, y: -14…14 from the middle row. */
function bandStitch(x: number, y: number, rose: boolean): string {
  const dy = Math.abs(y);
  if (dy > 13) return x % 2 ? RED : CREAM; // looped edge
  if (dy > 12) return CREAM;
  const dx = Math.abs(x - TILE / 2);
  if (rose) {
    // the big rose: a diamond, four round flowers and four leaves
    const ring = dx + dy;
    if (ring <= 6) return ring === 0 ? "#ffffff" : ring === 3 ? CREAM : ring < 3 ? "#8c0f1a" : RED;
    const f = Math.hypot(dx - 7, dy - 8);
    if (f < 3.6) return f < 1 ? "#ffd15a" : RED;
    const l = Math.abs(dx - 14 - (dy - 7) * 0.5);
    if (dy > 2 && dy < 12 && l < 3 - Math.abs(dy - 7) * 0.5) return l < 0.6 ? "#7cc48e" : GREEN;
    if (dx > 9 && dx + dy < 13 && dy < 3) return INK;
    if (dx > 17 && dy < 9 - (20 - dx) * 2) return RED;
    return CREAM;
  }
  // eight-pointed star between two chevrons, with red triangles where the tiles meet
  const star = Math.max(dx, dy) <= 4 || dx + dy <= 6;
  if (star) {
    if (dx <= 1 && dy <= 1) return "#ffd15a";
    return dx === dy && dx > 1 ? "#8c0f1a" : Math.max(dx, dy) === 3 && Math.min(dx, dy) === 0 ? CREAM : RED;
  }
  const arm = dx + dy * 0.85; // chevrons point away from the star
  if (arm > 12 && arm <= 16.5) return arm > 15 ? INK : GREEN;
  const u = 20 - dx;
  if (dy > 4 && u < (dy - 4) * 0.95) return u < 1 && dy === 9 ? CREAM : RED;
  return CREAM;
}

function paintSoil(c: Ctx) {
  cell(c, 0, 0, SOIL_LOOP, SOIL_H, INK);
  const stones = (y: number, h: number, seed: number) => {
    let x = 0;
    for (let i = 0; x < SOIL_LOOP; i++) {
      const w = Math.min(15 + ((i * 7 + seed) % 5) * 2, SOIL_LOOP - x);
      const end = SOIL_LOOP - x - w < 12 ? SOIL_LOOP - x : w;
      cell(c, x + 1, y, end - 2, h, "#dcb27c");
      cell(c, x, y + 1, end - 1, h - 2, "#dcb27c");
      cell(c, x + 1, y, end - 3, Math.ceil(h * 0.45), "#f3d6a4");
      cell(c, x + 2, y, end - 6, 1, "#ffecc8");
      cell(c, x + 1, y + h - 2, end - 2, 2, "#b98a58");
      cell(c, x + 3 + ((i * 5 + seed) % 6), y + Math.floor(h * 0.45), 4, 1, "#f3d6a4");
      cell(c, x + 5 + ((i * 3 + seed) % 5), y + h - 4, 3, 1, "#c79a66");
      x += end;
    }
  };
  stones(1, 12, 1);
  for (let y = 0; y < BAND_H; y++) for (let x = 0; x < SOIL_LOOP; x++) cell(c, x, BAND + y, 1, 1, bandStitch(x % TILE, y - 14, Math.floor(x / TILE) % 3 === 1));
  for (let y = 1; y < BAND_H; y += 2) for (let x = y % 4 === 1 ? 0 : 1; x < SOIL_LOOP; x += 2) cell(c, x, BAND + y, 1, 1, "rgba(60,30,20,0.07)"); // weave
  stones(BAND + BAND_H + 2, 11, 3);
  stones(BAND + BAND_H + 14, SOIL_H - BAND - BAND_H - 14, 4);
  cell(c, 0, BAND + BAND_H + 1, SOIL_LOOP, SOIL_H, "rgba(46,20,30,0.28)"); // the lower wall lies in the shade
}

// ───────────── the bird ─────────────
const F = 0.76; // units per cell
/** One frame of bird.png in cells, and the middle of the body. Frames: wings up, level, down; then eyes shut. */
const BIRD = { w: 93, h: 87, x: 60, y: 48 };

export function createPalestineTheme(): Theme {
  const hills = picture(hillsUrl);
  const city = picture(cityUrl);
  const near = picture(nearUrl);
  const bird = picture(birdUrl);
  const pipes = picture(pipesUrl);
  // poppy petals and olive leaves on the wind
  const rnd = mulberry(48);
  const petals = Array.from({ length: 12 }, (_, i) => ({ x: rnd() * W, y: 250 + rnd() * 290, ph: rnd() * 6.28, sp: 0.35 + rnd() * 0.5, col: i % 3 ? "#e2303b" : "#7f9a52" }));

  /** A picture whose pixels are cells, repeated along the horizon. */
  const strip = (v: View, key: string, img: HTMLImageElement | null, { w, h, speed }: typeof CITY, y: number) => {
    if (!img) return;
    v.art.strip(v.c, key, v.bg * speed, y, w * B, h * B, (g) => {
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, w * B, h * B);
    }, B);
  };

  return {
    id: "palestine",
    label: "عصفور فلسطين",
    blurb: "عصفور الشمس فوق القدس",
    pillarWidth: PIPE_W,
    title: ["عصفور", "فلسطين"],
    subtitle: "عصفور الشمس فوق القدس",
    overTitle: "العصفور هيرجع يطير!",
    overTitles: ["العصفور هيرجع يطير!", "باقي زي الزيتون!", "قوم يا بطل!", "الأمل لسه موجود!"],
    strings: {
      play: "طير يا عصفور",
      ready: "افرد جناحك!",
    },
    trail: "255,255,255",
    zenith: "82,184,240",
    death: ["32,196,146", "62,70,226", "255,168,36", "84,86,98"],
    additive: false,
    ui: {
      t0: "#ffffff",
      t1: "#ffe3a1",
      stroke: "#123b28",
      glow: "rgba(0,0,0,0)",
      p0: "#1e6a45",
      p1: "#0f2e20",
      border: "#e8c15a",
      band: false,
    },

    background(v: View) {
      const { c, art } = v;
      art.stamp(c, "sky", -10, -10, SKY_W * B, SKY_H * B, paintSky, B);
      art.strip(c, "clouds", v.bg * 0.05 + v.t * 0.05, CLOUDS.y, CLOUDS.w * B, CLOUDS.h * B, paintClouds, B);

      const kx = wrap(300 - v.bg * 0.07 - v.t * 0.03, W + 320) - 130;
      if (kx < W + 12) {
        const beat = Math.floor(v.t / 11) & 3;
        art.stamp(c, `kite|${beat}`, kx + Math.sin(v.t * 0.013) * 9, 150 + Math.sin(v.t * 0.021) * 8, KITE.w * B, KITE.h * B, (g) => paintKite(g, beat), B);
      }
      const fx = wrap(90 - v.bg * 0.06 + v.t * 0.22, W + 260) - 140;
      if (fx < W + 12) {
        FLOCK.forEach(([dx, dy], i) => {
          const beat = Math.floor(v.t / 9 + i * 0.7) & 1;
          art.stamp(c, `swallow|${beat}`, fx + dx, 262 + dy + Math.sin(v.t * 0.03 + i) * 3, 7 * P, 4 * P, (g) => paintSwallow(g, beat), P);
        });
      }

      strip(v, "hills", hills(), HILLS, HILLS_Y);
      const loop = CITY.w * B;
      const x = wrap(FLAG.x * B - v.bg * CITY.speed + 90, loop) - 90;
      if (x < W + 12) {
        const { w, h, room, frames, y } = FLAG;
        const i = Math.floor(wrap(v.t * 0.022, 1) * frames);
        art.stamp(c, `flag|${i}`, x + B * 2, y, w * B, (h + room + 4) * B, (g) => paintFlag(g, i / frames), B);
        art.stamp(c, "pole", x, y - B, B * 2, 55 * B, paintPole, B);
      }
      strip(v, "city", city(), CITY, CITY_Y);
      strip(v, "near", near(), NEAR, NEAR_Y);

      for (const p of petals) {
        const px = wrap(p.x - v.t * p.sp - v.bg * 0.5, W + 20) - 10;
        const py = p.y + Math.sin(v.t * 0.03 + p.ph) * 12;
        const flat = Math.sin(v.t * 0.06 + p.ph) > 0;
        c.fillStyle = p.col;
        c.fillRect(Math.round(px / P) * P, Math.round(py / P) * P, flat ? P * 2 : P, flat ? P : P * 2);
      }
    },

    pillar(v: View, p: PillarView) {
      const { c, art } = v;
      const img = pipes();
      if (!img) return;
      const pal = p.pal % 4;
      const h = PIPE_H * Q;
      art.stamp(c, `pipe|${pal}`, p.x, p.gapY + p.gap / 2, PIPE_W, h, (g) => paintPipe(g, img, pal, false), Q);
      art.stamp(c, `hang|${pal}`, p.x, p.gapY - p.gap / 2 - h, PIPE_W, h, (g) => paintPipe(g, img, pal, true), Q);
    },

    ground(v: View) {
      v.art.strip(v.c, "soil", v.bg, GROUND_Y, SOIL_LOOP * P, SOIL_H * P, paintSoil, P);
    },

    character(v: View, x: number, y: number, rot: number, phase: number, dead: boolean) {
      const { c, art } = v;
      const img = bird();
      if (!img) return;
      const frame = dead ? 3 : [0, 1, 2, 1][Math.floor(phase / 2.6) % 4];
      const { w, h } = BIRD;
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      art.stamp(c, `bird|${frame}`, -BIRD.x * F, -BIRD.y * F, w * F, h * F, (g) => {
        g.imageSmoothingQuality = "high"; // its cells are smaller than a screen pixel on small windows
        g.drawImage(img, frame * w, 0, w, h, 0, 0, w * F, h * F);
      });
      c.restore();
    },

    hit(p: PillarView) {
      return {
        bottom: pipePoints(p.x, p.gapY + p.gap / 2, GROUND_Y + 4),
        top: pipePoints(p.x, p.gapY - p.gap / 2, -10),
      };
    },

    score(v: View, score: number, pop: number) {
      pixelScore(v, score, pop, { P, ink: INK, dot: 3, edge: 2, color: () => "#ffffff" });
    },
  };
}
