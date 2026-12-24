import { GROUND_H, GROUND_Y, W, hash, mulberry, type PillarView, type Theme, type View } from "../common";
import { dither, pixelScore, pixels } from "../pixel";

// ─────────── "Pipe bird": a ruffled yellow bird, green pipes and a pale blue city ───────────
// Pixel art on a grid of 1.5×1.5 unit cells, painted once and enlarged with hard edges.

type Ctx = CanvasRenderingContext2D;

const P = 1.5;
const INK = "#33202e";
const { cell, blob, inked } = pixels(P, INK);

// ───────────── pipes ─────────────
interface Paint {
  edge: string;
  /** Stripes from the lit side to the shaded side. */
  gold: string;
  shine: string;
  light: string;
  mid: string;
  shade: string;
  deep: string;
  rim: string;
}
const PIPES: Paint[] = [
  { edge: "#103d05", gold: "#d1ee3f", shine: "#e7fc8a", light: "#b0ef41", mid: "#4ab60d", shade: "#2d8624", deep: "#287810", rim: "#77cb76" },
  { edge: "#5c1f04", gold: "#ffe04a", shine: "#fff3a0", light: "#ffc23c", mid: "#f08a12", shade: "#c4621a", deep: "#ab4e0e", rim: "#f0b070" },
  { edge: "#0a2c5e", gold: "#7fe6ff", shine: "#c8f6ff", light: "#5cc4ff", mid: "#1f86e0", shade: "#1f62b0", deep: "#17509a", rim: "#7fb4e8" },
  { edge: "#4a0c3e", gold: "#ffb0e0", shine: "#ffdcf2", light: "#ff86c8", mid: "#e0409a", shade: "#ac2f80", deep: "#96216e", rim: "#e08cc4" },
];
const BODY = 33; // cells
const CAP = 39;
const CAP_H = 24;
const PIPE_W = CAP * P;
const PIPE_H = 330; // cells, longer than any pipe on screen

function paintPipe(c: Ctx, p: Paint, hangs: boolean) {
  /** Cells measured from the open end, so both pipes share one drawing but keep their own light. */
  const at = (x: number, o: number, w: number, h: number, col: string) => cell(c, x, hangs ? PIPE_H - o - h : o, w, h, col);
  const stripes = (x: number, o: number, h: number, wide: boolean) => {
    const list: [string, number][] = wide
      ? [[p.gold, 3], [p.shine, 3], [p.light, 8], [p.mid, 2], [p.gold, 1], [p.mid, 7], [p.shade, 5], [p.deep, 8]]
      : [[p.gold, 2], [p.shine, 3], [p.light, 6], [p.mid, 2], [p.gold, 1], [p.mid, 6], [p.shade, 4], [p.deep, 7]];
    for (const [col, w] of list) {
      at(x, o, w, h, col);
      x += w;
    }
  };
  const bx = (CAP - BODY) / 2;
  at(bx, CAP_H, BODY, PIPE_H - CAP_H, p.edge);
  stripes(bx + 1, CAP_H + 2, PIPE_H - CAP_H - 2, false);
  at(bx + BODY - 3, CAP_H + 4, 1, PIPE_H - CAP_H - 4, p.rim);

  at(1, 0, CAP - 2, CAP_H, p.edge);
  at(0, 1, CAP, CAP_H - 2, p.edge);
  stripes(1, 1, CAP_H - 2, true);
  // the lip: bright on the open end, in shade where it meets the body
  at(1, 1, 3, 1, p.gold);
  at(4, 1, 9, 1, p.shine);
  at(13, 1, 10, 1, p.gold);
  at(23, 1, 15, 1, p.mid);
  at(1, CAP_H - 3, CAP - 2, 2, p.deep);
  at(CAP - 4, 3, 2, CAP_H - 6, p.rim);
  at(1, CAP_H - 1, CAP - 2, 1, p.edge);
}

function pipePoints(x: number, tipY: number, baseY: number): number[][] {
  const d = baseY > tipY ? 1 : -1;
  const inset = ((CAP - BODY) / 2) * P;
  const y = (o: number) => tipY + d * o * P;
  return [
    [x + inset, baseY],
    [x + inset, y(CAP_H)],
    [x + P, y(CAP_H)],
    [x, y(CAP_H - 1)],
    [x, y(1)],
    [x + P, tipY],
    [x + PIPE_W - P, tipY],
    [x + PIPE_W, y(1)],
    [x + PIPE_W, y(CAP_H - 1)],
    [x + PIPE_W - P, y(CAP_H)],
    [x + PIPE_W - inset, y(CAP_H)],
    [x + PIPE_W - inset, baseY],
  ];
}

// ───────────── scenery ─────────────
const SKY = "#9ae3fe";
const SKY_W = Math.ceil((W + 20) / P);
const SKY_H = Math.ceil((GROUND_Y + 16) / P);

function paintSky(c: Ctx) {
  cell(c, 0, 0, SKY_W, SKY_H, SKY);
  const sx = 196;
  const sy = 40;
  for (const [r, col] of [
    [62, "#9fe6ff"],
    [44, "#a8e9ff"],
    [30, "#b6eeff"],
    [15, "#dff7ff"],
    [11, "#ffffff"],
  ] as const) {
    blob(c, sx, sy, r, r, col);
  }
  // the light thins out towards the horizon
  for (let y = 150; y < SKY_H; y++) for (let x = 0; x < SKY_W; x++) if ((y - 150) / 120 > dither(x, y)) cell(c, x, y, 1, 1, "#a6e8fe");
}

const CLOUD_LOOP = 340;
const CLOUD_H = 110;
function paintClouds(c: Ctx) {
  const r = mulberry(21);
  // long thin wisps, each a few overlapping streaks
  for (const [x, y, n] of [
    [20, 66, 7],
    [92, 84, 5],
    [150, 40, 8],
    [236, 74, 9],
    [286, 26, 5],
  ]) {
    for (let i = 0; i < n; i++) {
      const w = 10 + Math.floor(r() * 26);
      const ox = x + Math.floor((i - n / 2) * 7 + r() * 8);
      const oy = y + Math.floor(Math.abs(i - n / 2) * 0.9 + r() * 4);
      cell(c, ox + 2, oy, w - 4, 1, "#c6f1ff");
      cell(c, ox, oy + 1, w, 2, i % 3 ? "#b2ecff" : "#d2f5ff");
      cell(c, ox + 4, oy + 3, w - 6, 1, "#a9e9ff");
    }
  }
}

const CITY_LOOP = 320;
const CITY_H = 182;
/** Blocks of flats and towers over a flat wall of the same blue. */
function paintCity(c: Ctx, far: boolean) {
  const col = far ? "#85d5f6" : "#65c3ea";
  const glass = far ? "#97def9" : "#84d0f0";
  const base = 66;
  const r = mulberry(far ? 12 : 4);
  cell(c, 0, base, CITY_LOOP, CITY_H - base, col);
  let x = 0;
  let last = 0;
  while (x < CITY_LOOP) {
    const w = Math.min(14 + Math.floor(r() * 16), CITY_LOOP - x);
    let h = 14 + Math.floor(r() * r() * 48);
    if (Math.abs(h - last) < 6) h = (h + 17) % 56;
    last = h;
    const top = base - h;
    const kind = w < 12 ? 0 : Math.floor(r() * 5);
    for (let i = 0; i < w; i++) {
      let y = top;
      if (kind === 1) y += Math.max(0, Math.floor((w * 0.55 - i) * 0.9)); // slanted glass tower
      if (kind === 2) y += i < 4 || i >= w - 4 ? 9 : i < 7 || i >= w - 7 ? 4 : 0; // steps
      if (kind === 3) y += i < w / 2 ? 0 : 8; // two halves
      if (kind === 4) y += Math.round((1 - Math.sqrt(Math.max(0, 1 - ((i - w / 2) / (w / 2)) ** 2))) * 6); // rounded roof
      if (y < base) cell(c, x + i, y, 1, base - y, col);
    }
    if (h > 22) {
      if (r() < 0.55) {
        for (let y = top + 13; y < base + 6; y += 5) for (let i = 4; i < w - 5; i += 5) if (r() < 0.8) cell(c, x + i, y, 2, 3, glass);
      } else {
        for (let y = top + 14; y < base + 2; y += 4) cell(c, x + 4, y, Math.max(4, w - 10), 2, glass);
      }
    }
    x += w + (r() < 0.35 ? 3 : 0);
  }
  // fade the foot of the city into a lighter haze
  if (!far) for (let y = 104; y < CITY_H; y++) for (let i = 0; i < CITY_LOOP; i++) if (((y - 104) / 78) * 0.7 > dither(i, y)) cell(c, i, y, 1, 1, "#74cbee");
}

const BUSH_LOOP = 270;
const BUSH_H = 32;
function paintBushes(c: Ctx) {
  const mound = (cx: number, rx: number, ry: number, seed: number) => {
    for (let i = Math.floor(cx - rx); i <= cx + rx; i++) {
      const u = (i + 0.5 - cx) / rx;
      if (Math.abs(u) >= 1) continue;
      const h = Math.round(Math.sqrt(1 - u * u) * ry + ((hash(i * 7 + seed) % 3) - 1) * 0.6);
      for (let k = 0; k < h; k++) {
        const y = BUSH_H - 1 - k;
        const jag = (hash((i >> 1) * 31 + (k >> 1) * 57 + seed) % 100) / 100;
        const v = k / ry; // 0 at the foot, 1 at the top
        const lit = v - u * u * 0.35 - (u > 0 ? u * 0.32 : 0) + (jag - 0.5) * 0.16;
        let col = "#5fa54a";
        if (lit > 0.74 && k < h - 1) col = "#a2e162";
        else if (lit > 0.42 || k >= h - 1) col = "#6fbe50";
        if (v < 0.24 + (jag - 0.5) * 0.3 + u * 0.12) col = "#42794a";
        if (v < 0.1 + (jag - 0.5) * 0.22 + u * 0.1) col = "#2b5848";
        cell(c, i, y, 1, 1, col);
        if (i < 0) cell(c, i + BUSH_LOOP, y, 1, 1, col);
        if (i >= BUSH_LOOP) cell(c, i - BUSH_LOOP, y, 1, 1, col);
      }
    }
  };
  for (const [x, rx, ry, s] of [
    [4, 22, 27, 3],
    [38, 17, 17, 5],
    [57, 11, 10, 9],
    [112, 24, 14, 13],
    [134, 10, 8, 17],
    [176, 17, 18, 19],
    [204, 25, 28, 23],
    [236, 15, 16, 29],
    [250, 12, 11, 31],
  ])
    mound(x, rx, ry, s);
}

const SOIL_LOOP = 240;
const SOIL_H = Math.ceil((GROUND_H + 12) / P);
function paintSoil(c: Ctx) {
  const u = (x: number) => (x / SOIL_LOOP) * Math.PI * 2;
  cell(c, 0, 0, SOIL_LOOP, SOIL_H, "#dba374");
  for (let y = 24; y < SOIL_H; y++) for (let x = 0; x < SOIL_LOOP; x++) if ((y - 24) / 40 > dither(x, y)) cell(c, x, y, 1, 1, "#c98e62");
  for (let y = 44; y < SOIL_H; y++) for (let x = 0; x < SOIL_LOOP; x++) if ((y - 44) / 26 > dither(x, y)) cell(c, x, y, 1, 1, "#b57a52");
  // stones, lit from above
  const r = mulberry(14);
  for (let i = 0; i < 34; i++) {
    const w = 2 + Math.floor(r() * 5);
    const x = Math.floor(r() * (SOIL_LOOP - w - 1));
    const y = 21 + Math.floor(r() * (SOIL_H - 26));
    const h = w > 4 ? 3 : 2;
    cell(c, x, y + 1, w + 1, h, "#a96d47");
    cell(c, x, y, w, h, i % 4 ? "#eebf93" : "#cfc4b4");
    cell(c, x + 1, y, w - 1, 1, i % 4 ? "#ffdcb8" : "#efe8dc");
  }
  // turf with a ragged fringe
  for (let x = 0; x < SOIL_LOOP; x++) {
    const step = x >> 1;
    const wave = Math.sin(u(x) * 7) * 2.2 + Math.sin(u(x) * 13 + 1) * 1.8 + (hash(step) % 3) - 1;
    const h = Math.round(11 + wave);
    cell(c, x, h + 2, 1, 3, "#c58b60");
    cell(c, x, 0, 1, h, "#61a443");
    cell(c, x, h, 1, 2, "#4a8847");
    if ((hash(x * 3 + 1) & 7) === 0) cell(c, x, 4, 1, 2 + (hash(x) % 3), "#7cc052");
  }
  cell(c, 0, 0, SOIL_LOOP, 1, "#305823");
  cell(c, 0, 1, SOIL_LOOP, 2, "#9edc60");
  cell(c, 0, 3, SOIL_LOOP, 1, "#7cc052");
}

// ───────────── the bird ─────────────
const BIRD_W = 28;
const BIRD_H = 24;
/** `wing`: 0 raised, 1 level, 2 lowered. */
function paintBird(c: Ctx, wing: number, dead: boolean) {
  c.translate(13 * P, 12 * P);
  // tail
  inked(c, -9.5, -1.5, 2.6, 1.2, "#e2a42e");
  inked(c, -9, 1, 2.6, 1.2, "#f3c33c");
  // tuft of head feathers
  for (const [x, y, h] of [
    [-2, -9, 3],
    [0, -10, 4],
    [2, -9, 3],
  ]) {
    cell(c, x - 1, y, 3, h, INK);
  }
  // body, lit from the upper left, with a pale belly
  inked(c, 0, 0, 8.8, 7, "#f8d84a");
  cell(c, -2, -8, 1, 2, "#f8d84a");
  cell(c, 0, -9, 1, 3, "#fdeb8c");
  cell(c, 2, -8, 1, 2, "#f8d84a");
  for (let j = -7; j < 7; j++) {
    for (let i = -9; i < 9; i++) {
      const dx = (i + 0.5) / 8.8;
      const dy = (j + 0.5) / 7;
      if (dx * dx + dy * dy > 1) continue;
      const lit = -dy * 0.9 - dx * 0.25;
      if (lit > 0.52) cell(c, i, j, 1, 1, "#fdeb8c");
      else if (dy > 0.36 && dx > -0.2 && dx < 0.72) cell(c, i, j, 1, 1, "#fff0b8");
      else if (lit < -0.46) cell(c, i, j, 1, 1, "#e2a83a");
    }
  }
  // face
  if (dead) {
    inked(c, 4.5, -3, 3.6, 3.6, "#ffffff");
    cell(c, 2, -3, 5, 1, INK); // shut
    cell(c, 2, -4, 1, 1, INK);
    cell(c, 6, -4, 1, 1, INK);
  } else {
    inked(c, 4.5, -3, 3.6, 3.6, "#ffffff");
    cell(c, 3, 0, 4, 1, "#cfe2ea");
    cell(c, 5, -4, 2, 3, INK); // looking ahead, with a glint
    cell(c, 5, -4, 1, 1, "#9fb6c8");
  }
  cell(c, 1, 2, 3, 2, "#ff9f58");
  // beak
  cell(c, 7, 0, 5, 1, INK);
  cell(c, 6, 1, 8, 2, INK);
  cell(c, 6, 3, 8, 1, INK);
  cell(c, 6, 4, 7, 1, INK);
  cell(c, 7, 5, 4, 1, INK);
  cell(c, 7, 1, 5, 1, "#ff7048");
  cell(c, 7, 2, 6, 1, "#ea3a22");
  cell(c, 7, 4, 5, 1, "#b8261a");
  // wing
  const [wx, wy, rx, ry] = [
    [-6.5, -5, 3, 4.2],
    [-5.5, 0.5, 4.6, 2.8],
    [-5.5, 4, 3, 3.8],
  ][wing];
  inked(c, wx, wy, rx, ry, "#ffe98c");
  const tip = wing ? 1 : -1; // feathers get darker towards the tip
  blob(c, wx, wy + tip * ry * 0.45, rx * 0.75, ry * 0.45, "#f0bf4a");
  blob(c, wx, wy - tip * ry * 0.35, rx * 0.7, ry * 0.4, "#fff8d0");
}

export function createBirdTheme(): Theme {
  return {
    id: "bird",
    label: "عصفور المواسير",
    blurb: "عصفور أصفر ومواسير خضرا",
    pillarWidth: PIPE_W,
    title: ["عصفور", "المواسير"],
    subtitle: "رفرف وعدّي من بينهم",
    overTitle: "خبطت في الماسورة!",
    overTitles: ["خبطت في الماسورة!", "الريش طار!", "الأرض قريبة أوي!", "عصفور وقع!"],
    strings: {
      play: "طير!",
      ready: "فرد جناحك!",
    },
    trail: "255,255,255",
    zenith: "146,222,252",
    death: ["255,224,96", "255,255,255", "234,58,34", "253,235,140"],
    additive: false,
    ui: {
      t0: "#ffffff",
      t1: "#ffe04a",
      stroke: "#1c3a10",
      glow: "rgba(0,0,0,0)",
      p0: "#2f8f3a",
      p1: "#124a1e",
      border: "#d1ee3f",
      band: false,
    },

    background(v: View) {
      const { c, art } = v;
      art.stamp(c, "sky", -10, -10, SKY_W * P, SKY_H * P, paintSky, P);
      art.strip(c, "clouds", v.bg * 0.05 + v.t * 0.06, 20, CLOUD_LOOP * P, CLOUD_H * P, paintClouds, P);
      art.strip(c, "city-far", v.bg * 0.09 + 200, GROUND_Y - CITY_H * P - 12, CITY_LOOP * P, CITY_H * P, (g) => paintCity(g, true), P);
      art.strip(c, "city", v.bg * 0.18, GROUND_Y - CITY_H * P + 3, CITY_LOOP * P, CITY_H * P, (g) => paintCity(g, false), P);
    },

    pillar(v: View, p: PillarView) {
      const { c, art } = v;
      const pal = p.pal % PIPES.length;
      const h = PIPE_H * P;
      art.stamp(c, `pipe|${pal}`, p.x, p.gapY + p.gap / 2, PIPE_W, h, (g) => paintPipe(g, PIPES[pal], false), P);
      art.stamp(c, `hang|${pal}`, p.x, p.gapY - p.gap / 2 - h, PIPE_W, h, (g) => paintPipe(g, PIPES[pal], true), P);
    },

    ground(v: View) {
      const { c, art } = v;
      art.strip(c, "bushes", v.bg, GROUND_Y - BUSH_H * P + 1, BUSH_LOOP * P, BUSH_H * P, paintBushes, P);
      art.strip(c, "soil", v.bg, GROUND_Y, SOIL_LOOP * P, SOIL_H * P, paintSoil, P);
    },

    character(v: View, x: number, y: number, rot: number, phase: number, dead: boolean) {
      const { c, art } = v;
      const wing = dead ? 1 : [0, 1, 2, 1][Math.floor(phase / 2.6) % 4];
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      art.stamp(c, `bird|${wing}|${dead}`, -13 * P, -12 * P, BIRD_W * P, BIRD_H * P, (g) => paintBird(g, wing, dead), P);
      c.restore();
    },

    hit(p: PillarView) {
      return {
        bottom: pipePoints(p.x, p.gapY + p.gap / 2, GROUND_Y + 4),
        top: pipePoints(p.x, p.gapY - p.gap / 2, -10),
      };
    },

    score(v: View, score: number, pop: number) {
      pixelScore(v, score, pop, { P, ink: "#101010", dot: 3, edge: 2, color: () => "#ffffff" });
    },
  };
}
