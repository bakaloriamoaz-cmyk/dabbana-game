import farUrl from "../../assets/madrid/far.webp";
import nearUrl from "../../assets/madrid/near.webp";
import pitchUrl from "../../assets/madrid/pitch.webp";
import skyUrl from "../../assets/madrid/sky.webp";
import spritesUrl from "../../assets/madrid/sprites.webp";
import { picture } from "../art";
import { GROUND_H, GROUND_Y, W, hash, mulberry, poly, rr, wrap, type PillarView, type Theme, type View } from "../common";

// ─────────── "Night at the Bernabéu": Zlatan in his Paris shirt juggles a ball through a full stadium ───────────
// Layers, back to front: sky, the stands with the club's flags, the touchline (boards, Madrid's players of today and
// yesterday in the home kit, the dugout, photographers), then the obstacles: marble columns that carry the
// Champions League cup below, floodlights on their masts above.
// The crest is the club's own version without the cross on the crown, as it is used in the Gulf.

type Ctx = CanvasRenderingContext2D;
type Box = readonly [x: number, y: number, w: number, h: number];

/** Pieces of sprites.webp; columns and lamps in the colours of four kits: white, violet, navy, orange. */
const CUPS: Box[] = [2, 174, 346, 518].map((x) => [x, 2, 168, 330]);
const SHAFTS: Box[] = [
  [404, 615, 168, 114],
  [576, 615, 168, 114],
  [748, 615, 168, 114],
  [2, 765, 168, 114],
];
const BASES: Box[] = [
  [747, 765, 168, 54],
  [2, 883, 168, 54],
  [174, 883, 168, 54],
  [346, 883, 168, 54],
];
const LAMPS: Box[] = [246, 418, 590, 762].map((x) => [x, 336, 168, 236]);
const MASTS: Box[] = [
  [690, 2, 118, 275],
  [812, 2, 118, 275],
  [2, 336, 118, 275],
  [124, 336, 118, 275],
];
const CELLS: Box[] = [259, 381, 503, 625].map((x) => [x, 765, 118, 71]);
const KICK: Box = [2, 615, 130, 146];
const GLIDE: Box = [136, 615, 130, 146];
const OUT: Box = [270, 615, 130, 146];
const BALL: Box = [518, 883, 46, 46];
const CREST: Box = [174, 765, 81, 108];

const PIPE_W = 70;
const K = PIPE_W / 168; // game units per picture pixel
const COLUMN_H = 356; // longer than any column on screen
const LAMP_H = 490;
const BEAM_W = 150;
const BEAM_H = 190;

/** Outlines in picture pixels, from the open end: how far in from the side, how far from the end. The ribbons are only cloth. */
const COLUMN_EDGE = [
  [41, 228],
  [33, 220],
  [27, 211],
  [16, 202],
  [9, 193],
  [7, 181],
  [18, 171],
  [50, 162],
  [67, 149],
  [64, 141],
  [51, 129],
  [20, 77],
  [12, 59],
  [10, 38],
  [11, 26],
  [16, 13],
  [21, 6],
  [32, 0],
];
const LAMP_EDGE = [
  [43, 236],
  [43, 227],
  [16, 225],
  [4, 217],
  [0, 205],
  [0, 41],
  [4, 29],
  [16, 21],
  [64, 20],
  [70, 8],
  [80, 0],
];

const FAR_K = 1 / 2.5;
const FAR_LOOP = 2004 * FAR_K;
const FAR_H = 616 * FAR_K;
const FAR_Y = GROUND_Y + 10 - FAR_H;
const FAR_SPEED = 0.12;
const FAR_START = -66;
const NEAR_K = 1 / 2.4;
const NEAR_LOOP = 5251 * NEAR_K;
const NEAR_H = 307 * NEAR_K;
const NEAR_SPEED = 0.42;
const NEAR_START = 40;
const PITCH_LOOP = 954 * NEAR_K;
const PITCH_H = GROUND_H + 11;
/** Rows of seats, as [first, last] height in the game. */
const SEATS = [
  [FAR_Y + 142 * FAR_K, FAR_Y + 226 * FAR_K],
  [FAR_Y + 412 * FAR_K, FAR_Y + 520 * FAR_K],
];

/** Light falling from a lamp. */
function paintBeam(c: Ctx) {
  const g = c.createLinearGradient(0, 0, 0, BEAM_H);
  g.addColorStop(0, "rgba(255,244,214,0.05)");
  g.addColorStop(1, "rgba(255,236,190,0)");
  c.fillStyle = g;
  for (let k = 1; k > 0.3; k -= 0.09) {
    poly(c, [
      [BEAM_W / 2 - 30 * k, 0],
      [BEAM_W / 2 + 30 * k, 0],
      [BEAM_W / 2 + (BEAM_W / 2) * k, BEAM_H],
      [BEAM_W / 2 - (BEAM_W / 2) * k, BEAM_H],
    ]);
    c.fill();
  }
}

const SCORE_W = 104;
const CREST_H = 34;
const CREST_W = (CREST_H * CREST[2]) / CREST[3];
const SCORE_H = CREST_H + 48;
/** The stadium's scoreboard: dark screen, gold frame and the crest on top. */
function paintScoreboard(c: Ctx, img: HTMLImageElement | null) {
  const x = SCORE_W / 2;
  const top = CREST_H - 9;
  rr(c, 1.5, top, SCORE_W - 3, SCORE_H - top - 1.5, 9);
  c.fillStyle = "#1a0b38";
  c.fill();
  rr(c, 3, top + 1.5, SCORE_W - 6, SCORE_H - top - 4.5, 8);
  c.fillStyle = "#e6b54c";
  c.fill();
  rr(c, 6, top + 4.5, SCORE_W - 12, SCORE_H - top - 10.5, 5.5);
  const g = c.createLinearGradient(0, top + 4, 0, SCORE_H);
  g.addColorStop(0, "#2c1660");
  g.addColorStop(1, "#130829");
  c.fillStyle = g;
  c.fill();
  c.fillStyle = "rgba(190,150,255,0.09)"; // the dots of the screen
  for (let py = top + 7; py < SCORE_H - 8; py += 3) for (let px = 9; px < SCORE_W - 8; px += 3) c.fillRect(px, py, 1.4, 1.4);
  if (img) c.drawImage(img, ...CREST, x - CREST_W / 2, 0, CREST_W, CREST_H);
}

/** Closed outline of an obstacle: both sides of `half`, joined at the open end. */
function outline(x: number, tip: number, base: number, half: number[][]): number[][] {
  const d = base > tip ? K : -K;
  const side = half.map(([i, o]) => [i * K, tip + d * o]);
  return [[side[0][0], base], ...side, ...side.map(([i, y]) => [PIPE_W - i, y]).reverse(), [PIPE_W - side[0][0], base]].map(([i, y]) => [x + i, y]);
}

const FK = 0.365; // the player
const MIDDLE = [65.5, 71.9]; // his middle, in picture pixels
const BALL_R = 7.4;
const PAPER = ["#ffffff", "#f0c04e", "#8a4be0", "#ffffff", "#e9e2ff"];

export function createMadridTheme(): Theme {
  const sky = picture(skyUrl);
  const far = picture(farUrl);
  const near = picture(nearUrl);
  const pitch = picture(pitchUrl);
  const sprites = picture(spritesUrl);
  const rnd = mulberry(1902);
  const confetti = Array.from({ length: 24 }, (_, i) => ({ x: rnd() * (W + 20), y: rnd() * GROUND_Y, ph: rnd() * 6.28, fall: 0.45 + rnd() * 0.7, w: 2.4 + rnd() * 2, color: PAPER[i % PAPER.length] }));

  const paintColumn = (c: Ctx, img: HTMLImageElement, pal: number) => {
    const top = CUPS[pal][3] * K;
    const h = SHAFTS[pal][3] * K;
    for (let y = top; y < COLUMN_H; y += h) c.drawImage(img, ...SHAFTS[pal], 0, y - 0.2, PIPE_W, h + 0.4);
    c.drawImage(img, ...CUPS[pal], 0, 0, PIPE_W, top);
  };
  const paintLamp = (c: Ctx, img: HTMLImageElement, pal: number) => {
    const w = MASTS[pal][2] * K;
    const x = (PIPE_W - w) / 2;
    const lamp = LAMP_H - LAMPS[pal][3] * K;
    const mast = lamp + 11 - MASTS[pal][3] * K;
    const h = CELLS[pal][3] * K;
    for (let y = mast - h; y > -h; y -= h) c.drawImage(img, ...CELLS[pal], x, y, w, h + 0.4);
    c.drawImage(img, ...MASTS[pal], x, mast, w, MASTS[pal][3] * K);
    c.drawImage(img, ...LAMPS[pal], 0, lamp, PIPE_W, LAMPS[pal][3] * K);
  };

  return {
    id: "madrid",
    label: "ليلة البرنابيو",
    blurb: "زلاتان بطقم باريس · هلا مدريد",
    pillarWidth: PIPE_W,
    title: ["ليلة", "البرنابيو"],
    subtitle: "هلا مدريد .. وبس",
    overTitle: "خبطت في العارضة!",
    overTitles: ["خبطت في العارضة!", "كارت أحمر!", "تسلل!", "الريال بيرجع دايمًا!"],
    strings: {
      play: "صفّر يا حكم",
      retry: "ماتش تاني",
      ready: "سخّن يا إبرا!",
    },
    trail: "255,226,150",
    zenith: "6,8,52",
    death: ["28,40,92", "226,28,48", "255,255,255", "240,192,78"],
    additive: false,
    ui: {
      t0: "#ffffff",
      t1: "#ffcf5c",
      stroke: "#25104f",
      glow: "rgba(168,104,255,0.6)",
      p0: "#4d2c9c",
      p1: "#1b0d42",
      border: "#e6b54c",
      band: false,
    },

    background(v: View) {
      const { c, art } = v;
      const skyImg = sky();
      if (skyImg) art.stamp(c, "sky", -10, -10, W + 20, 358, (g) => g.drawImage(skyImg, 0, 0, W + 20, 358));
      else {
        c.fillStyle = "#241a5c";
        c.fillRect(-10, -10, W + 20, GROUND_Y + 20);
      }

      const farImg = far();
      const seats = v.bg * FAR_SPEED + FAR_START;
      if (farImg) art.strip(c, "far", seats, FAR_Y, FAR_LOOP, FAR_H, (g) => g.drawImage(farImg, 0, 0, FAR_LOOP, FAR_H));

      // flashes in the crowd
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < 9; i++) {
        const u = v.t / 34 + i * 0.37;
        const n = hash(Math.floor(u) * 9 + i + 5);
        const age = u % 1;
        if (age > 0.4) continue;
        const x = wrap((n % FAR_LOOP) - seats + 20, FAR_LOOP) - 20;
        if (x > W + 20) continue;
        const [from, to] = SEATS[n & 1];
        art.glow(c, "255,255,255", x, from + (((n >> 8) % 97) / 97) * (to - from), i % 3 ? 7 : 12, 1 - age * 2.5);
      }
      c.globalCompositeOperation = "source-over";

      const nearImg = near();
      if (nearImg) art.strip(c, "near", v.bg * NEAR_SPEED + NEAR_START, GROUND_Y + 5 - NEAR_H, NEAR_LOOP, NEAR_H, (g) => g.drawImage(nearImg, 0, 0, NEAR_LOOP, NEAR_H));

      // paper snow from the upper tier
      for (const p of confetti) {
        const y = wrap(p.y + v.t * p.fall, GROUND_Y + 10) - 10;
        const x = wrap(p.x - v.bg * 0.5 + Math.sin(v.t * 0.03 + p.ph) * 9, W + 20) - 10;
        const turn = Math.cos(v.t * 0.11 + p.ph);
        c.fillStyle = p.color;
        c.globalAlpha = 0.45 + 0.5 * Math.abs(turn);
        c.fillRect(x, y, p.w, 0.6 + p.w * 0.8 * Math.abs(turn));
      }
      c.globalAlpha = 1;
    },

    pillar(v: View, p: PillarView) {
      const { c, art } = v;
      const img = sprites();
      if (!img) return;
      const pal = p.pal % CUPS.length;
      const low = p.gapY + p.gap / 2;
      const high = p.gapY - p.gap / 2;
      art.stamp(c, `column|${pal}`, p.x, low - 0.6, PIPE_W, COLUMN_H, (g) => paintColumn(g, img, pal));
      const foot = BASES[pal][3] * K;
      art.stamp(c, `base|${pal}`, p.x, GROUND_Y + 3 - foot, PIPE_W, foot, (g) => g.drawImage(img, ...BASES[pal], 0, 0, PIPE_W, foot));

      art.stamp(c, `lamp|${pal}`, p.x, high + 0.6 - LAMP_H, PIPE_W, LAMP_H, (g) => paintLamp(g, img, pal));
      c.globalCompositeOperation = "lighter";
      art.stamp(c, "beam", p.x + (PIPE_W - BEAM_W) / 2, high - 12, BEAM_W, BEAM_H, paintBeam);
      art.glow(c, "255,240,200", p.x + PIPE_W / 2, high - 48, 62, 0.34 + 0.03 * Math.sin(v.t * 0.09 + p.id));
      c.globalCompositeOperation = "source-over";
    },

    ground(v: View) {
      const { c, art } = v;
      const img = pitch();
      if (!img) {
        c.fillStyle = "#2f8a1e";
        c.fillRect(-10, GROUND_Y - 1, W + 20, PITCH_H);
        return;
      }
      art.strip(c, "pitch", v.bg, GROUND_Y - 1, PITCH_LOOP, PITCH_H, (g) => {
        g.drawImage(img, 0, 0, PITCH_LOOP, PITCH_H);
        const s = g.createLinearGradient(0, 0, 0, PITCH_H); // night falls on the near side
        s.addColorStop(0, "rgba(18,8,52,0.28)");
        s.addColorStop(0.12, "rgba(18,8,52,0.02)");
        s.addColorStop(1, "rgba(18,8,52,0.34)");
        g.fillStyle = s;
        g.fillRect(0, 0, PITCH_LOOP, PITCH_H);
      });
    },

    character(v: View, x: number, y: number, rot: number, _phase: number, dead: boolean) {
      const { c, art } = v;
      const img = sprites();
      if (!img) return;
      // Every flap is a kick: the ball leaves his boot, rises, and is back at his feet when he drops.
      // While he waits on the menu he keeps it in the air by himself.
      const waits = v.vy === 0;
      const u = waits ? (v.t * 0.022) % 1 : Math.max(0, Math.min(1, (v.vy + 7.2) / 13.5));
      const kicks = waits ? u < 0.26 : v.vy < -2.6;
      const [name, box] = dead ? (["out", OUT] as const) : kicks ? (["kick", KICK] as const) : (["glide", GLIDE] as const);
      const [mx, my] = MIDDLE;
      const w = box[2] * FK;
      const h = box[3] * FK;
      c.save();
      c.translate(x, y);
      c.rotate(rot * 0.8);
      art.stamp(c, name, -mx * FK, -my * FK, w, h, (g) => g.drawImage(img, ...box, 0, 0, w, h));
      if (!dead) {
        c.translate(29.5 - 5 * u, 6.5 + 11 * u - 100 * u * (1 - u));
        c.rotate(v.t * 0.16);
        art.stamp(c, "ball", -BALL_R, -BALL_R, BALL_R * 2, BALL_R * 2, (g) => g.drawImage(img, ...BALL, 0, 0, BALL_R * 2, BALL_R * 2));
      }
      c.restore();
    },

    score({ c, art }: View, score: number, pop: number) {
      const img = sprites();
      const s = 1 + pop * 0.16;
      c.save();
      c.translate(W / 2, 92);
      c.scale(s, s);
      art.stamp(c, `scoreboard|${!!img}`, -SCORE_W / 2, 29 - SCORE_H, SCORE_W, SCORE_H, (g) => paintScoreboard(g, img));
      art.text(c, String(score), 0, 1, 42, { fill: "#ffffff", fill2: "#ffe08a", stroke: "#3b1c80", lw: 4, max: SCORE_W - 22 });
      c.restore();
    },

    hit(p: PillarView) {
      return {
        bottom: outline(p.x, p.gapY + p.gap / 2, GROUND_Y + 4, COLUMN_EDGE),
        top: outline(p.x, p.gapY - p.gap / 2, Math.min(-10, p.gapY - p.gap / 2 - LAMP_H), LAMP_EDGE),
      };
    },
  };
}
