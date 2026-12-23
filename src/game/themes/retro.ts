import { GROUND_H, GROUND_Y, LOOP, PILLAR_W, W, mulberry, wrap, type PillarView, type Theme, type View } from "../common";

// ─────────── "Retro arcade": an original 8-bit look with a pixel fly and castle towers ───────────

const OUT = "#1b1020";
const P = 2; // sprite cell size
const BANDS = ["#1f1850", "#2f2270", "#4a2a8c", "#7a3a9c", "#b0489a", "#e0607f", "#ff8a5c", "#ffb86b"];
// [base, light, dark]
const STONES = [
  ["#8f8aa8", "#b9b4d4", "#5d5878"],
  ["#c9a46a", "#e8c98c", "#8f6f3a"],
  ["#6fa8a0", "#9dd0c8", "#3f6f68"],
  ["#c98a9a", "#e8b2c0", "#8a4a5a"],
];

const DIGITS: Record<string, string[]> = {
  "0": ["111", "101", "101", "101", "111"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["111", "001", "111", "100", "111"],
  "3": ["111", "001", "111", "001", "111"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "111", "001", "111"],
  "6": ["111", "100", "111", "101", "111"],
  "7": ["111", "001", "001", "001", "001"],
  "8": ["111", "101", "111", "101", "111"],
  "9": ["111", "101", "111", "001", "111"],
};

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

export function createRetroTheme(): Theme {
  const rnd = mulberry(5);
  const stars = Array.from({ length: 34 }, () => ({ x: Math.floor(rnd() * (W / 4)) * 4, y: Math.floor((rnd() * 200) / 4) * 4, ph: Math.floor(rnd() * 60) }));
  const city: { x: number; w: number; h: number; lit: boolean[]; ant: boolean }[] = [];
  let cx = 0;
  while (cx < LOOP - 24) {
    const w = Math.min(24 + Math.floor(rnd() * 6) * 4, LOOP - cx);
    const h = 40 + Math.floor(rnd() * 20) * 4;
    const lit: boolean[] = [];
    for (let i = 0; i < 40; i++) lit.push(rnd() < 0.35);
    city.push({ x: cx, w, h, lit, ant: rnd() < 0.3 });
    cx += w + 4 * Math.floor(rnd() * 2);
  }
  const clouds = [
    { x: 40, y: 150, s: 1 },
    { x: 220, y: 230, s: 0.8 },
    { x: 330, y: 90, s: 1.2 },
  ];

  const rect = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) => {
    c.fillStyle = col;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  };

  /** Filled ellipse made of square cells (sprite units). */
  const pe = (c: CanvasRenderingContext2D, ox: number, oy: number, rx: number, ry: number, col: string) => {
    c.fillStyle = col;
    for (let j = Math.floor(oy - ry); j <= Math.ceil(oy + ry); j++) {
      for (let i = Math.floor(ox - rx); i <= Math.ceil(ox + rx); i++) {
        const dx = (i + 0.5 - ox) / rx;
        const dy = (j + 0.5 - oy) / ry;
        if (dx * dx + dy * dy <= 1) c.fillRect(i * P, j * P, P, P);
      }
    }
  };
  const part = (c: CanvasRenderingContext2D, ox: number, oy: number, rx: number, ry: number, col: string) => {
    pe(c, ox, oy, rx + 1, ry + 1, OUT);
    pe(c, ox, oy, rx, ry, col);
  };
  const cell = (c: CanvasRenderingContext2D, i: number, j: number, col: string, w = 1, h = 1) => {
    c.fillStyle = col;
    c.fillRect(i * P, j * P, w * P, h * P);
  };

  const tower = (c: CanvasRenderingContext2D, x0: number, tipY: number, baseY: number, pal: string[]) => {
    const [base, light, dark] = pal;
    const d = baseY > tipY ? 1 : -1;
    const x = Math.round(x0);
    const xs = x - 4;
    const len = Math.abs(baseY - tipY);
    const R = (ax: number, o0: number, bx: number, o1: number, col: string) => {
      const y0 = tipY + d * o0;
      const y1 = tipY + d * o1;
      c.fillStyle = col;
      c.fillRect(ax, Math.min(y0, y1), bx - ax, Math.abs(y1 - y0));
    };
    const merlons = [0, 20, 40, 60];
    // outlines
    for (const mx of merlons) R(xs + mx - 2, -2, xs + mx + 14, 10, OUT);
    R(xs - 2, 6, xs + 74, 24, OUT);
    R(x - 2, 20, x + PILLAR_W + 2, len + 6, OUT);
    // merlons + cap band
    for (const mx of merlons) {
      R(xs + mx, 0, xs + mx + 12, 10, base);
      R(xs + mx, 0, xs + mx + 3, 10, light);
    }
    R(xs, 8, xs + 72, 22, base);
    R(xs, 8, xs + 72, 10, light);
    R(xs, 19, xs + 72, 22, dark);
    // body
    R(x, 22, x + PILLAR_W, len + 4, base);
    R(x, 22, x + 4, len + 4, light);
    R(x + PILLAR_W - 6, 22, x + PILLAR_W, len + 4, dark);
    for (let o = 26, row = 0; o < len + 4; o += 12, row++) {
      R(x, o, x + PILLAR_W, o + 2, dark);
      for (let jx = x + 14 + (row % 2) * 8; jx < x + PILLAR_W - 4; jx += 16) R(jx, o + 2, jx + 2, o + 12, dark);
    }
  };

  return {
    id: "retro",
    label: "كلاسيك ريترو",
    blurb: "بيكسل 8-بت وأبراج قلعة",
    title: ["الدبّانة", "ريترو"],
    subtitle: "على أصولها... 8 بت",
    overTitle: "خلصت اللعبة!",
    cheers: [],
    trail: "255,255,255",
    death: ["255,255,255", "255,90,90", "255,220,90", "140,220,255"],
    additive: false,
    sound: "chip",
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
      const c = v.c;
      c.imageSmoothingEnabled = false;
      const bh = Math.ceil(GROUND_Y / BANDS.length);
      for (let i = 0; i < BANDS.length; i++) rect(c, -4, i * bh, W + 8, bh + 1, BANDS[i]);
      for (let i = 1; i < BANDS.length; i++) {
        const y0 = i * bh;
        for (let r = 0; r < 2; r++) {
          for (let x = (r % 2) * 4; x < W; x += 8) {
            rect(c, x, y0 + r * 4, 4, 4, BANDS[i - 1]);
            rect(c, x + 4 - (r % 2) * 8 + (r % 2 ? 0 : 0), y0 - 8 + r * 4, 4, 4, BANDS[i]);
          }
        }
      }
      for (const s of stars) {
        if ((Math.floor(v.t / 30) + s.ph) % 3 === 0) continue;
        rect(c, wrap(s.x - v.bg * 0.02, W), s.y, 4, 4, "#fff6d0");
      }
      // pixel sun
      const SX = 280;
      const SY = 404;
      for (let j = -10; j <= 10; j++) {
        for (let i = -10; i <= 10; i++) {
          const dd = i * i + j * j;
          if (dd <= 100) rect(c, SX + i * 4, SY + j * 4, 4, 4, dd <= 49 ? "#fff3b0" : "#ffd35a");
        }
      }
      // stepped pyramids
      const pOff = v.bg * 0.06;
      for (const [wx, bw] of [
        [120, 150],
        [250, 90],
      ]) {
        const sx = Math.round(wrap(wx - pOff, LOOP) / 4) * 4;
        const sxx = sx > LOOP - 100 ? sx - LOOP : sx;
        if (sxx > W + 90) continue;
        const rows = Math.floor(bw / 8);
        const base = GROUND_Y - 72;
        for (let r = 0; r < rows; r++) {
          const w = 8 + r * 8;
          const y = base - (rows - r) * 4;
          rect(c, sxx - w / 2, y, w, 4, "#9a4a7c");
          rect(c, sxx, y, w / 2, 4, "#c0587a");
        }
      }
      // pixel clouds
      for (const cl of clouds) {
        const x = Math.round((wrap(cl.x - v.bg * 0.1 - v.t * 0.05, W + 160) - 80) / 4) * 4;
        const y = cl.y;
        const u = 4 * cl.s;
        const col = "#ffd1e8";
        rect(c, x, y + u * 2, u * 10, u * 2, col);
        rect(c, x + u * 2, y + u, u * 6, u, col);
        rect(c, x + u * 3, y, u * 3, u, col);
        rect(c, x, y + u * 4, u * 10, 2, "#e89ac0");
      }
      // city silhouette
      const off = wrap(v.bg * 0.3, LOOP);
      for (const b of city) {
        let sx = wrap(b.x - off, LOOP);
        if (sx > LOOP - 60) sx -= LOOP;
        sx = Math.round(sx / 4) * 4;
        if (sx > W + 8 || sx + b.w < -8) continue;
        const top = GROUND_Y - b.h;
        rect(c, sx, top, b.w, b.h + 4, "#2a1a4a");
        rect(c, sx, top, b.w, 4, "#3a2862");
        if (b.ant) {
          rect(c, sx + 8, top - 16, 4, 16, "#2a1a4a");
          rect(c, sx + 4, top - 12, 12, 4, "#2a1a4a");
        }
        const cols = Math.floor((b.w - 8) / 8);
        for (let r = 0; r < Math.floor((b.h - 12) / 12); r++) {
          for (let k = 0; k < cols; k++) {
            if (b.lit[(r * cols + k) % 40]) rect(c, sx + 6 + k * 8, top + 10 + r * 12, 4, 4, "#ffd27a");
          }
        }
      }
    },

    pillar(v: View, p: PillarView) {
      const pal = STONES[p.pal % STONES.length];
      tower(v.c, p.x, p.gapY + p.gap / 2, GROUND_Y + 4, pal);
      tower(v.c, p.x, p.gapY - p.gap / 2, -6, pal);
    },

    ground(v: View) {
      const c = v.c;
      c.imageSmoothingEnabled = false;
      rect(c, -4, GROUND_Y, W + 8, GROUND_H + 4, "#c8873f");
      rect(c, -4, GROUND_Y, W + 8, 4, "#ffd08a");
      rect(c, -4, GROUND_Y + 4, W + 8, 4, "#6b3b1c");
      const s = Math.floor(v.bg) % 32;
      for (let row = 0, y = GROUND_Y + 8; y < GROUND_Y + GROUND_H + 4; y += 16, row++) {
        rect(c, -4, y, W + 8, 2, "#8f5a2a");
        const o = (row % 2) * 16;
        for (let x = -32 - s + o; x < W + 32; x += 32) {
          rect(c, x, y + 2, 2, 14, "#8f5a2a");
          rect(c, x + 2, y + 2, 28, 2, "#e0a05a");
        }
      }
      rect(c, -4, GROUND_Y + GROUND_H - 4, W + 8, 8, "#6b3b1c");
    },

    character(v: View, x: number, y: number, _rot: number, phase: number, dead: boolean) {
      const c = v.c;
      c.save();
      c.imageSmoothingEnabled = false;
      c.translate(Math.round(x / 2) * 2, Math.round(y / 2) * 2);
      if (dead) c.scale(1, -1);
      const up = !dead && Math.floor(phase / 3) % 2 === 0;
      const sw = dead ? 0 : Math.floor(v.t / 6) % 2;

      // far wing
      if (up) part(c, -2.5, -6, 5, 1.8, "#9fb8dc");
      else part(c, -6.5, -3, 5, 1.6, "#9fb8dc");
      // legs
      for (const lx of [-4, -1, 2]) {
        cell(c, lx, 3, OUT, 1, 3 + (lx === -1 ? sw : 1 - sw));
        cell(c, lx - 1, 6 + (lx === -1 ? sw : 1 - sw), OUT, 2, 1);
      }
      // body
      part(c, -5.5, 1.5, 5.2, 3.8, "#4a4a5e");
      for (const i of [-8, -5]) cell(c, i, 0, "#8a8a9e", 1, 3);
      cell(c, -9, 0, "#6e6e82", 2, 1);
      part(c, 0, 0, 4.6, 3.8, "#3b3b4c");
      for (const i of [-2, 0, 2]) cell(c, i, -3, "#9a9aae", 1, 2);
      part(c, 5.5, 0.5, 3.6, 3.4, "#2a2a38");
      part(c, 6.8, -1, 2.4, 2.6, "#ff3b3b");
      cell(c, 6, 1, "#a01020", 1, 1);
      cell(c, 7, -2, "#ffffff", 1, 1);
      cell(c, 9, 2, "#7a5636", 1, 1);
      cell(c, 10, 3, "#7a5636", 1, 1);
      // near wing
      if (up) part(c, -3, -7.5, 5.6, 2, "#e6f0ff");
      else part(c, -7, -4.5, 5.4, 1.8, "#e6f0ff");
      cell(c, up ? -5 : -9, up ? -8 : -5, "#ffffff", 2, 1);
      c.restore();
    },

    hit(p: PillarView) {
      return {
        bottom: towerPoints(p.x, p.gapY + p.gap / 2, GROUND_Y + 4),
        top: towerPoints(p.x, p.gapY - p.gap / 2, -6),
      };
    },

    score(v: View, score: number, pop: number) {
      const c = v.c;
      c.save();
      c.imageSmoothingEnabled = false;
      const s = String(score);
      const u = pop > 0.4 ? 9 : 8;
      const totalW = s.length * 4 * u - u;
      const x0 = Math.round((W - totalW) / 2 / 4) * 4;
      const y0 = 70;
      const draw = (dx: number, dy: number, col: string) => {
        c.fillStyle = col;
        for (let n = 0; n < s.length; n++) {
          const g = DIGITS[s[n]];
          for (let r = 0; r < 5; r++) {
            for (let k = 0; k < 3; k++) if (g[r][k] === "1") c.fillRect(x0 + n * 4 * u + k * u + dx, y0 + r * u + dy, u, u);
          }
        }
      };
      for (const [dx, dy] of [
        [-3, 0],
        [3, 0],
        [0, -3],
        [0, 3],
        [3, 3],
        [-3, 3],
        [3, -3],
        [-3, -3],
      ])
        draw(dx, dy, OUT);
      draw(0, 5, "#a04a7c");
      draw(0, 0, "#ffffff");
      c.restore();
    },
  };
}
