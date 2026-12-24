import { GROUND_H, GROUND_Y, W, type PillarView, type Theme, type View } from "../common";
import { dither, pixelScore, pixels } from "../pixel";
import { BIRD_H, BIRD_W, INK, P, PLUMAGE, paintBird } from "./classicBird";
import { HEADS, classicControls } from "./classicControls";

// ─────────── "Classic": the look of the first one-button bird games on phones ───────────
// A low-resolution screen of 144×256 dots: a still sky with clouds and a pale town, round pipes, a striped
// lawn on sand. Every other try is played at night, and the bird changes its colour. Drawn from scratch.

type Ctx = CanvasRenderingContext2D;

const { cell, blob } = pixels(P, INK);

// ───────────── pipes ─────────────
/** From the lit side to the shaded side. */
const PIPES = [
  ["#e4fd8b", "#cbe878", "#a5ca58", "#83a944", "#689130", "#558022"],
  ["#ffe2a8", "#fdbd74", "#f0914c", "#d86a32", "#b64c26", "#97391c"],
  ["#d2f6ff", "#9fdff6", "#63bce6", "#3f97cc", "#2e76ae", "#215c92"],
  ["#fff8b4", "#fbe274", "#ecc244", "#cf9d2c", "#a87c1e", "#866016"],
];
const CAP = 26; // cells
const CAP_H = 12;
const PIPE_W = CAP * P;
const PIPE_H = 210; // cells, longer than any pipe on screen

function paintPipe(c: Ctx, tones: string[], hangs: boolean) {
  /** Rows are counted from the open end, so both pipes share one drawing. */
  const at = (x: number, o: number, w: number, h: number, col: string) => cell(c, x, hangs ? PIPE_H - o - h : o, w, h, col);
  /** A round surface: bright near the left, darker and darker towards the right, blended with dots. */
  const round = (x: number, o: number, w: number, h: number) => {
    for (let i = 0; i < w; i++) {
      const t = (i + 0.5) / w;
      const tone = t < 0.12 ? 1.4 - t * 11 : t < 0.24 ? 0 : Math.min(5, ((t - 0.24) / 0.52) * 5);
      for (let j = 0; j < h; j++) at(x + i, o + j, 1, 1, tones[Math.min(5, Math.floor(tone + dither(i, j)))]);
    }
  };
  at(1, CAP_H, CAP - 2, PIPE_H - CAP_H, INK);
  round(2, CAP_H, CAP - 4, PIPE_H - CAP_H);
  at(2, CAP_H, CAP - 4, 1, tones[5]); // shade under the rim
  at(0, 0, CAP, CAP_H, INK);
  round(1, 1, CAP - 2, CAP_H - 2);
  at(1, 1, CAP - 2, 1, tones[hangs ? 3 : 0]);
  at(1, CAP_H - 2, CAP - 2, 1, tones[hangs ? 0 : 3]);
}

function pipePoints(x: number, tipY: number, baseY: number): number[][] {
  const rim = tipY + (baseY > tipY ? 1 : -1) * CAP_H * P;
  return [
    [x + P, baseY],
    [x + P, rim],
    [x, rim],
    [x, tipY],
    [x + PIPE_W, tipY],
    [x + PIPE_W, rim],
    [x + PIPE_W - P, rim],
    [x + PIPE_W - P, baseY],
  ];
}

// ───────────── the still picture behind ─────────────
interface Hour {
  sky: string;
  cloud: string;
  far: string;
  wall: string;
  edge: string;
  pane: string;
  bush: string;
  twig: string;
  star?: string;
}
const DAY: Hour = { sky: "#4ec0ca", cloud: "#e9fcd9", far: "#dcf3cf", wall: "#d0edc8", edge: "#9fdcd2", pane: "#a9e0cd", bush: "#5ee270", twig: "#50cb69" };
const NIGHT: Hour = { sky: "#008793", cloud: "#00a9b8", far: "#0095a2", wall: "#007c88", edge: "#007c88", pane: "#fcb800", bush: "#00a300", twig: "#00b817", star: "#c4f4dc" };
const isNight = (v: View) => v.run % 2 === 1;

const BACK_W = Math.ceil((W + 20) / P);
const BACK_H = Math.ceil((GROUND_Y + 16) / P);
const FOOT = BACK_H - 4; // where the ground begins
const TOWN = 72; // the town repeats after so many cells

function paintBack(c: Ctx, h: Hour) {
  cell(c, 0, 0, BACK_W, BACK_H, h.sky);
  if (h.star) {
    for (const [x, y, big] of [[14, 22, 0], [31, 58, 1], [52, 12, 0], [47, 96, 0], [73, 44, 0], [88, 78, 1], [101, 20, 1], [118, 60, 0], [139, 34, 0], [132, 104, 0], [20, 116, 0], [70, 118, 0]]) {
      cell(c, x, y, 1, 1, h.star);
      if (big) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) cell(c, x + a, y + b, 1, 1, h.star);
    }
  }
  // clouds: a bank of round heaps
  for (const [x, top, r] of [[2, 45, 13], [19, 34, 9], [33, 37, 10], [52, 46, 14], [71, 37, 10], [87, 43, 12], [104, 36, 9], [119, 41, 11], [135, 47, 14], [150, 38, 11]]) {
    blob(c, x, FOOT - top + r, r, r, h.cloud);
  }
  cell(c, 0, FOOT - 29, BACK_W, 29, h.cloud);

  for (let t = -TOWN; t < BACK_W; t += TOWN) {
    for (const [x, w, top] of [[4, 11, 29], [27, 9, 33], [38, 12, 27], [58, 13, 31]]) cell(c, t + x, FOOT - top, w, top, h.far);
    // x, width, height, and how the roof looks: 0 flat, 1 with a step on the left, 2 with a hut on top
    for (const [x, w, top, roof] of [[8, 12, 25, 1], [21, 9, 19, 0], [30, 14, 34, 2], [45, 10, 24, 1], [54, 12, 28, 0], [65, 8, 20, 1]]) {
      const X = t + x;
      const Y = FOOT - top;
      const block = (bx: number, by: number, bw: number) => {
        cell(c, bx, by, bw, FOOT - by, h.edge);
        cell(c, bx + 1, by + 1, bw - 2, FOOT - by - 1, h.wall);
      };
      if (roof === 1) block(X, Y + 4, w);
      if (roof === 2) block(X + 4, Y - 3, w - 6);
      block(roof === 1 ? X + 4 : X, Y, roof === 1 ? w - 4 : w);
      if (roof === 1) cell(c, X + 1, Y + 5, 5, FOOT - Y - 5, h.wall);
      for (let y = Y + 7; y < FOOT - 14; y += 4) {
        for (let i = 2; i < w - 2; i += 3) if (!h.star || (x * 7 + y * 3 + i * 5) % 11 > 2) cell(c, X + i, y, h.star ? 1 : 2, 2, h.pane);
      }
    }
  }

  // bushes, each with a darker rim where it overlaps the one behind it
  for (const [x, top, r] of [[0, 17, 9], [13, 15, 8], [26, 18, 10], [41, 14, 8], [54, 17, 9], [68, 15, 8], [80, 18, 10], [95, 15, 8], [108, 17, 9], [122, 14, 8], [135, 18, 10], [149, 16, 9]]) {
    blob(c, x, FOOT - top + r, r + 0.4, r + 0.4, h.twig);
    blob(c, x, FOOT - top + r + 1, r, r, h.bush);
  }
  cell(c, 0, FOOT - 8, BACK_W, BACK_H - FOOT + 8, h.bush);
  for (const [x, y] of [[8, 6], [30, 7], [47, 5], [62, 7], [77, 5], [100, 7], [115, 5], [128, 7], [143, 6]]) {
    for (let i = 0; i < 4; i++) cell(c, x + i, FOOT - y - (i === 0 || i === 3 ? 0 : 1), 1, 1, h.twig);
  }
}

// ───────────── the ground ─────────────
const STRIPE = 12; // cells
const SOIL_W = STRIPE * 12;
const SOIL_H = Math.ceil((GROUND_H + 12) / P);
function paintSoil(c: Ctx) {
  cell(c, 0, 0, SOIL_W, SOIL_H, "#ded895");
  cell(c, 0, 0, SOIL_W, 1, INK);
  cell(c, 0, 1, SOIL_W, 1, "#e4fd8b");
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < SOIL_W; x++) cell(c, x, 2 + y, 1, 1, (x + y) % STRIPE < STRIPE / 2 ? "#73bf2e" : "#9ce659");
  }
  cell(c, 0, 9, SOIL_W, 1, "#558022");
  cell(c, 0, 10, SOIL_W, 1, "#d7a84c");
}

// ───────────── the name of the game, on the menu ─────────────
/** The first row of a letter is 4 above the small letters; they are 10 high, and tails hang 3 below. */
const LETTERS: Record<string, string[]> = {
  F: ["########", "########", "########", "###.....", "###.....", "#######.", "#######.", "#######.", "###.....", "###.....", "###.....", "###.....", "###.....", "###....."],
  A: [".########.", "##########", "##########", "###....###", "###....###", "###....###", "##########", "##########", "##########", "###....###", "###....###", "###....###", "###....###", "###....###"],
  l: ["###", "###", "###", "###", "###", "###", "###", "###", "###", "###", "###", "###", "###", "###"],
  a: ["", "", "", "", ".#######.", "#########", "###...###", "......###", ".########", "#########", "###...###", "###...###", "#########", ".########"],
  p: ["", "", "", "", "########.", "#########", "#########", "###...###", "###...###", "###...###", "###...###", "#########", "#########", "########.", "###......", "###......", "###......"],
  y: ["", "", "", "", "###...###", "###...###", "###...###", "###...###", "###...###", "###...###", "###...###", "#########", "#########", ".########", "......###", "#########", "########."],
  n: ["", "", "", "", "########.", "#########", "#########", "###...###", "###...###", "###...###", "###...###", "###...###", "###...###", "###...###"],
  h: ["###......", "###......", "###......", "###......", "########.", "#########", "#########", "###...###", "###...###", "###...###", "###...###", "###...###", "###...###", "###...###"],
  t: ["", "###...", "###...", "###...", "######", "######", "######", "###...", "###...", "###...", "###...", "######", "######", ".#####"],
  i: ["###", "###", "###", "...", "###", "###", "###", "###", "###", "###", "###", "###", "###", "###"],
  g: ["", "", "", "", ".########", "#########", "#########", "###...###", "###...###", "###...###", "###...###", "#########", "#########", ".########", "......###", "#########", "########."],
};
const wordWidth = (word: string) => [...word].reduce((w, l) => w + Math.max(...LETTERS[l].map((r) => r.length)) + 1, -1);

/** One word with its middle at column `cx`: `fill` with a `shade` along the lower edges, a white rim if wanted, and an outline. */
function paintWord(c: Ctx, word: string, cx: number, y: number, fill: string, shade: string, rim: boolean) {
  const layer = (grow: number, dy: number, col: string) => {
    let x = Math.round(cx - wordWidth(word) / 2);
    for (const l of word) {
      LETTERS[l].forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          if (row[i] !== "#") continue;
          for (let a = -grow; a <= grow; a++) {
            const b = Math.min(grow, Math.floor(grow * 1.5) - Math.abs(a));
            cell(c, x + i - b, y + j + a + dy, b * 2 + 1, 1, col);
          }
          if (!grow && LETTERS[l][j + 1]?.[i] !== "#") cell(c, x + i, y + j, 1, 1, shade);
        }
      });
      x += Math.max(...LETTERS[l].map((r) => r.length)) + 1;
    }
  };
  const edge = rim ? 2 : 1;
  layer(edge, 1, INK);
  layer(edge, 0, INK);
  if (rim) layer(1, 0, "#fafafa");
  layer(0, 0, fill);
}

export const LOGO_W = 90; // cells
export const LOGO_H = 43;
export function paintLogo(c: Ctx) {
  paintWord(c, "Flappy", LOGO_W / 2 - 8, 3, "#fafafa", "#dcd2d8", false);
  paintWord(c, "Anything", LOGO_W / 2, 22, "#fca048", "#e86a18", true);
}

export function createClassicTheme(): Theme {
  return {
    id: "classic",
    label: "الكلاسيكي",
    blurb: "شكل ألعاب العصفور الأولى على الموبايل",
    pillarWidth: PIPE_W,
    title: ["الكلاسيكي", ""],
    subtitle: "أي حاجة تطير!",
    overTitle: "خلصت!",
    strings: {
      play: "العب",
      ready: "استعد!",
    },
    logo(v, y) {
      v.art.stamp(v.c, "logo", (W - LOGO_W * P) / 2, y - (LOGO_H * P) / 2, LOGO_W * P, LOGO_H * P, paintLogo, P);
    },
    controls: classicControls,
    plain: true,
    trail: "255,255,255",
    zenith: (v) => (isNight(v) ? "0,135,147" : "78,192,202"),
    death: ["255,255,255"],
    additive: false,
    ui: {
      t0: "#fafafa",
      t1: "#fafafa",
      stroke: INK,
      glow: "rgba(0,0,0,0)",
      p0: "#ded895",
      p1: "#ded895",
      border: INK,
      band: false,
      heads: HEADS,
    },

    background(v: View) {
      const night = isNight(v);
      v.art.stamp(v.c, `back|${night}`, -10, -10, BACK_W * P, BACK_H * P, (g) => paintBack(g, night ? NIGHT : DAY), P);
    },

    pillar(v: View, p: PillarView) {
      const { c, art } = v;
      const pal = p.pal % PIPES.length;
      const h = PIPE_H * P;
      art.stamp(c, `pipe|${pal}`, p.x, p.gapY + p.gap / 2, PIPE_W, h, (g) => paintPipe(g, PIPES[pal], false), P);
      art.stamp(c, `hang|${pal}`, p.x, p.gapY - p.gap / 2 - h, PIPE_W, h, (g) => paintPipe(g, PIPES[pal], true), P);
    },

    ground(v: View) {
      v.art.strip(v.c, "soil", v.bg, GROUND_Y, SOIL_W * P, SOIL_H * P, paintSoil, P);
    },

    character(v: View, x: number, y: number, rot: number, phase: number, dead: boolean) {
      const { c, art } = v;
      const color = v.run % PLUMAGE.length;
      const wing = dead ? 1 : [0, 1, 2, 1][Math.floor(phase / 3) % 4];
      const w = BIRD_W * P;
      const h = BIRD_H * P;
      c.save();
      // it falls on its beak and stays there, a little higher so that the beak is not in the ground
      c.translate(x, y - 7 * Math.max(0, Math.min(1, (rot - 1.1) / (Math.PI / 2 - 1.1))));
      c.rotate(Math.min(rot, Math.PI / 2));
      art.stamp(c, `bird|${color}|${wing}`, -w / 2, -h / 2, w, h, (g) => paintBird(g, color, wing), P);
      c.restore();
    },

    hit(p: PillarView) {
      return {
        bottom: pipePoints(p.x, p.gapY + p.gap / 2, GROUND_Y + 4),
        top: pipePoints(p.x, p.gapY - p.gap / 2, -10),
      };
    },

    score(v: View, score: number) {
      pixelScore(v, score, 0, { P, dot: 2, edge: 1, ink: "#000000", color: () => "#ffffff" });
    },
  };
}
