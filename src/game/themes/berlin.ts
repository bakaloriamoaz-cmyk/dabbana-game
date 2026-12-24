import farUrl from "../../assets/berlin/far.webp";
import nearUrl from "../../assets/berlin/near.webp";
import roadUrl from "../../assets/berlin/road.webp";
import skyUrl from "../../assets/berlin/sky.webp";
import spritesUrl from "../../assets/berlin/sprites.webp";
import { picture } from "../art";
import { GROUND_H, GROUND_Y, W, hash, mulberry, poly, wrap, type PillarView, type Theme, type View } from "../common";

// ─────────── "Fall of Berlin": Che Guevara flies over the burning Nazi capital, spring 1945 ───────────
// Layers, back to front: sky, searchlights, bombers and flak, the ruined city, wrecks in the street,
// then the obstacles: concrete flak towers below, bombs on chains above. He was never there: it is a daydream.
// The swastikas belong to the enemy only, never to his plane: torn, burnt banners and a broken eagle.

type Ctx = CanvasRenderingContext2D;
type Box = readonly [x: number, y: number, w: number, h: number];

/** Pieces of sprites.webp; bombs and towers in one paint per palette. */
const BOMBS: Box[] = [2, 147, 292, 437].map((x) => [x, 2, 141, 378]);
const HEADS: Box[] = [2, 160, 318, 476].map((x) => [x, 384, 154, 205]);
const SHAFTS: Box[] = [
  [277, 593, 154, 57],
  [435, 593, 154, 57],
  [2, 731, 154, 57],
  [160, 731, 154, 57],
];
const PLANE: Box = [2, 593, 220, 134];
const CHAIN: Box = [226, 593, 47, 83];

const PIPE_W = 66;
const K = PIPE_W / 154; // game units per picture pixel
const TOWER_H = 478; // longer than any tower on screen
const BOMB_W = 141 * K;
const BOMB_H = 378 * K;
const BOMB_X = (PIPE_W - BOMB_W) / 2;
const CHAIN_W = 47 * K;
const CHAIN_H = 83 * K;
const CHAINS = 10;

/** Outlines in picture pixels, from the open end: how far in from the side, how far from the end. */
const TOWER_EDGE = [
  [30, 76],
  [21, 72],
  [16, 54],
  [8, 48],
  [0, 35],
  [0, 17],
  [5, 5],
  [15, 0],
];
const BOMB_EDGE = [
  [51, 372],
  [51, 344],
  [16, 340],
  [0, 330],
  [0, 288],
  [5, 279],
  [21, 256],
  [15, 244],
  [7, 220],
  [4, 172],
  [4, 98],
  [9, 76],
  [19, 52],
  [27, 40],
  [38, 28],
  [51, 16],
  [62, 4],
  [66, 0],
];

const K2 = 1 / 2.1; // backgrounds
const FAR_LOOP = 2162 * K2;
const FAR_H = 456 * K2;
const FAR_SPEED = 0.1;
const FAR_START = 330; // the menu opens on the burnt-out dome
const NEAR_LOOP = 1710 * K2;
const NEAR_H = 517 * K2;
const NEAR_SPEED = 0.36;
const NEAR_START = 30; // the banner on the left, the broken eagle on the right of the buttons
const NEAR_Y = GROUND_Y + 7 - NEAR_H;
/** Fires in near.webp, in picture pixels. */
const FIRES = [
  [294, 443],
  [559, 474],
  [962, 449],
  [1181, 387],
  [1294, 438],
  [1487, 474],
  [1579, 433],
];

const BEAM_W = 74;
const BEAM_H = 430;
/** Light of a searchlight: narrow and bright at the bottom, wide and faint at the top. */
function paintBeam(c: Ctx) {
  const g = c.createLinearGradient(0, BEAM_H, 0, 0);
  g.addColorStop(0, "rgba(214,230,255,0.055)");
  g.addColorStop(0.6, "rgba(190,212,255,0.024)");
  g.addColorStop(1, "rgba(180,205,255,0)");
  c.fillStyle = g;
  for (let k = 1; k > 0.25; k -= 0.06) {
    poly(c, [
      [BEAM_W / 2 - 2 * k, BEAM_H],
      [BEAM_W / 2 + 2 * k, BEAM_H],
      [BEAM_W / 2 + (BEAM_W / 2) * k, 0],
      [BEAM_W / 2 - (BEAM_W / 2) * k, 0],
    ]);
    c.fill();
  }
}

/** A four-engined bomber far away, seen from the side and a little from below. */
function paintBomber(c: Ctx) {
  c.fillStyle = "#080c18";
  c.beginPath();
  c.ellipse(13, 5, 11.5, 1.7, 0, 0, Math.PI * 2);
  c.fill();
  poly(c, [
    [1.6, 5],
    [0.6, 0.8],
    [3.2, 0.8],
    [5.6, 4],
  ]);
  c.fill();
  poly(c, [
    [11, 5],
    [18, 5],
    [14.6, 8.8],
    [11.4, 8.8],
  ]);
  c.fill();
  c.fillStyle = "rgba(176,202,246,0.75)"; // moonlight on its back
  c.fillRect(5, 3.3, 14, 0.5);
}
const SQUADRON = [
  [0, 0],
  [-24, -11],
  [-26, 12],
  [-50, -21],
  [-54, 25],
];

/** Smoke of a shell that burst among the planes. */
function paintPuff(c: Ctx) {
  const r = mulberry(5);
  for (let i = 0; i < 16; i++) {
    const a = r() * 6.28;
    const d = r() * 7;
    c.fillStyle = i % 3 ? "rgba(38,34,44,0.5)" : "rgba(92,78,84,0.4)";
    c.beginPath();
    c.arc(13 + Math.cos(a) * d, 13 + Math.sin(a) * d * 0.8, 2.4 + r() * 3.2, 0, Math.PI * 2);
    c.fill();
  }
}

// the street: cobbles, tram rails, craters and rubble
const ROAD_LOOP = 400;
const ROAD_H = GROUND_H + 11;

/** Closed outline of an obstacle: both sides of `half`, joined at the open end. */
function outline(x: number, tip: number, base: number, half: number[][], inset: number): number[][] {
  const d = base > tip ? K : -K;
  const side = half.map(([i, o]) => [inset + i * K, tip + d * o]);
  return [[side[0][0], base], ...side, ...side.map(([i, y]) => [PIPE_W - i, y]).reverse(), [PIPE_W - side[0][0], base]].map(([i, y]) => [x + i, y]);
}

const PK = 0.315; // the plane
const PLANE_AT = [117, 82]; // the middle of the plane and its pilot, in picture pixels

export function createBerlinTheme(): Theme {
  const sky = picture(skyUrl);
  const far = picture(farUrl);
  const near = picture(nearUrl);
  const road = picture(roadUrl);
  const sprites = picture(spritesUrl);
  const rnd = mulberry(1945);
  const embers = Array.from({ length: 20 }, () => ({ x: rnd() * (W + 20), y: rnd() * 420, ph: rnd() * 6.28, up: 0.35 + rnd() * 0.6, r: 2.5 + rnd() * 3.5 }));

  const paintTower = (c: Ctx, img: HTMLImageElement, pal: number) => {
    const top = HEADS[pal][3] * K;
    const h = SHAFTS[pal][3] * K;
    for (let y = top; y < TOWER_H; y += h) c.drawImage(img, ...SHAFTS[pal], 0, y - 0.2, PIPE_W, h + 0.4);
    c.drawImage(img, ...HEADS[pal], 0, 0, PIPE_W, top);
  };

  return {
    id: "berlin",
    label: "سقوط برلين",
    blurb: "برلين 1945 · نهاية النازية",
    pillarWidth: PIPE_W,
    title: ["سقوط", "برلين"],
    subtitle: "1945 · آخر أيام النازية",
    overTitle: "الطيارة وقعت!",
    overTitles: ["الطيارة وقعت!", "إصابة مباشرة!", "الثورة مستمرة!", "حتى النصر!"],
    strings: {
      play: "إقلاع",
      ready: "سخّن المحرّك!",
    },
    trail: "96,88,94",
    zenith: "14,22,42",
    death: ["255,150,50", "255,214,120", "70,62,66", "120,112,116"],
    additive: false,
    ui: {
      t0: "#fff1cf",
      t1: "#ff9a3a",
      stroke: "#170c0e",
      glow: "rgba(255,104,28,0.55)",
      p0: "#43473a",
      p1: "#1b1e18",
      border: "#c9a052",
      band: false,
    },

    background(v: View) {
      const { c, art } = v;
      const skyImg = sky();
      if (skyImg) art.stamp(c, "sky", -10, -10, W + 20, 567, (g) => g.drawImage(skyImg, 0, 0, W + 20, 567));
      else {
        c.fillStyle = "#1a1c33";
        c.fillRect(-10, -10, W + 20, GROUND_Y + 20);
      }

      // searchlights standing in the city
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < 4; i++) {
        const x = wrap(70 + (i * FAR_LOOP) / 4 - v.bg * FAR_SPEED + 260, FAR_LOOP) - 260;
        if (x > W + 200) continue;
        c.save();
        c.translate(x, GROUND_Y - 100);
        c.rotate(Math.sin(v.t * 0.007 + i * 2.1) * 0.42 + (i % 2 ? -0.12 : 0.12));
        art.stamp(c, "beam", -BEAM_W / 2, -BEAM_H, BEAM_W, BEAM_H, paintBeam);
        c.restore();
      }
      c.globalCompositeOperation = "source-over";

      // bombers on their way, and shells bursting around them
      const sx = wrap(v.t * 0.3 - v.bg * 0.05 + 210, W + 420) - 60;
      const sy = 96 + Math.sin(v.t * 0.004) * 16;
      for (const [dx, dy] of SQUADRON) {
        if (sx + dx > -30 && sx + dx < W + 10) art.stamp(c, "bomber", sx + dx, sy + dy + Math.sin(v.t * 0.02 + dx) * 1.2, 26, 10, paintBomber);
      }
      for (let i = 0; i < 4; i++) {
        const u = v.t / 170 + i / 4;
        const n = hash(Math.floor(u) * 4 + i + 9);
        const age = u % 1;
        const x = 20 + (n % (W - 40)) - age * 14;
        const y = 34 + ((n >> 9) % 210);
        const size = 26;
        if (age < 0.07) {
          c.globalCompositeOperation = "lighter";
          art.glow(c, "255,190,110", x, y, 30, 1 - age * 11);
          c.globalCompositeOperation = "source-over";
        }
        c.globalAlpha = Math.min(1, age * 20) * (1 - age) * 0.8;
        art.stamp(c, "puff", x - size / 2, y - size / 2 - age * 5, size, size, paintPuff);
        c.globalAlpha = 1;
      }

      const farImg = far();
      if (farImg) art.strip(c, "far", v.bg * FAR_SPEED + FAR_START, GROUND_Y + 2 - FAR_H, FAR_LOOP, FAR_H, (g) => g.drawImage(farImg, 0, 0, FAR_LOOP, FAR_H));
      const nearImg = near();
      const scroll = v.bg * NEAR_SPEED + NEAR_START;
      if (nearImg) art.strip(c, "near", scroll, NEAR_Y, NEAR_LOOP, NEAR_H, (g) => g.drawImage(nearImg, 0, 0, NEAR_LOOP, NEAR_H));

      c.globalCompositeOperation = "lighter";
      FIRES.forEach(([fx, fy], i) => {
        const x = wrap(fx * K2 - scroll + 40, NEAR_LOOP) - 40;
        if (x > W + 40) return;
        const flicker = Math.sin(v.t * 0.23 + i * 2) * 0.5 + Math.sin(v.t * 0.37 + i) * 0.5;
        art.glow(c, "255,120,36", x, NEAR_Y + fy * K2, 34, 0.42 + flicker * 0.14);
      });
      for (const e of embers) {
        const x = wrap(e.x - v.bg * 0.3 + Math.sin(v.t * 0.02 + e.ph) * 12, W + 20) - 10;
        const rise = wrap(e.y + v.t * e.up, 420);
        art.glow(c, "255,150,60", x, GROUND_Y - rise, e.r, (1 - rise / 420) * (0.7 + 0.3 * Math.sin(v.t * 0.2 + e.ph)));
      }
      c.globalCompositeOperation = "source-over";
    },

    pillar(v: View, p: PillarView) {
      const { c, art } = v;
      const img = sprites();
      if (!img) return;
      const pal = p.pal % BOMBS.length;
      const low = p.gapY + p.gap / 2;
      const high = p.gapY - p.gap / 2;
      art.stamp(c, `tower|${pal}`, p.x, low - K, PIPE_W, TOWER_H, (g) => paintTower(g, img, pal));

      const top = high + 2 * K - BOMB_H;
      if (top > v.top - 14)
        art.stamp(c, "chain", p.x + (PIPE_W - CHAIN_W) / 2, top + 4 - CHAIN_H * CHAINS, CHAIN_W, CHAIN_H * CHAINS, (g) => {
          for (let i = 0; i < CHAINS; i++) g.drawImage(img, ...CHAIN, 0, i * CHAIN_H, CHAIN_W, CHAIN_H + 0.2);
        });
      art.stamp(c, `bomb|${pal}`, p.x + BOMB_X, top, BOMB_W, BOMB_H, (g) => g.drawImage(img, ...BOMBS[pal], 0, 0, BOMB_W, BOMB_H));
    },

    ground(v: View) {
      const { c, art } = v;
      const img = road();
      if (!img) {
        c.fillStyle = "#1d1a20";
        c.fillRect(-10, GROUND_Y - 1, W + 20, ROAD_H);
        return;
      }
      art.strip(c, "road", v.bg, GROUND_Y - 1, ROAD_LOOP, ROAD_H, (g) => {
        g.drawImage(img, 0, 0, ROAD_LOOP, ROAD_H);
        const s = g.createLinearGradient(0, 0, 0, 9); // the wrecks throw their shadow on it
        s.addColorStop(0, "rgba(10,8,12,0.85)");
        s.addColorStop(1, "rgba(10,8,12,0)");
        g.fillStyle = s;
        g.fillRect(0, 0, ROAD_LOOP, 9);
      });
    },

    character(v: View, x: number, y: number, rot: number, _phase: number, dead: boolean) {
      const { c, art } = v;
      const img = sprites();
      if (!img) return;
      const w = PLANE[2] * PK;
      const h = PLANE[3] * PK;
      const [mx, my] = PLANE_AT;
      const at = (px: number, py: number) => [(px - mx) * PK, (py - my) * PK] as const;
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      art.stamp(c, "plane", -mx * PK, -my * PK, w, h, (g) => g.drawImage(img, ...PLANE, 0, 0, w, h));

      // the propeller: a shimmering disc and one turning blade, or a bent one after a crash
      const [nx, ny] = at(203.5, 95.5);
      const reach = 14.5;
      const spin = dead ? 0.5 : Math.cos(v.t * 1.15);
      if (!dead) {
        c.fillStyle = "rgba(226,234,250,0.2)";
        c.beginPath();
        c.ellipse(nx, ny, 2.2, reach, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.lineCap = "round";
      for (const [width, color] of [
        [2.8, "#120e10"],
        [1.3, "#77757e"],
      ] as const) {
        c.lineWidth = width;
        c.strokeStyle = color;
        c.beginPath();
        c.moveTo(nx + (dead ? -4 : 0), ny - reach * spin);
        c.quadraticCurveTo(nx, ny, nx + (dead ? 3 : 0), ny + reach * spin);
        c.stroke();
      }

      c.globalCompositeOperation = "lighter";
      const [ex, ey] = at(186, 91.5);
      if (dead) art.glow(c, "255,120,40", ex, ey, 26, 0.75 + 0.2 * Math.sin(v.t * 0.5));
      else if (v.vy < 0) art.glow(c, "255,170,80", ex, ey, 9, Math.min(1, -v.vy / 4)); // flames from the exhausts on full throttle
      c.globalCompositeOperation = "source-over";
      c.restore();
    },

    hit(p: PillarView) {
      const high = p.gapY - p.gap / 2;
      return {
        bottom: outline(p.x, p.gapY + p.gap / 2, GROUND_Y + 4, TOWER_EDGE, 0),
        top: outline(p.x, high, Math.min(-10, high - BOMB_H), BOMB_EDGE, BOMB_X),
      };
    },
  };
}
