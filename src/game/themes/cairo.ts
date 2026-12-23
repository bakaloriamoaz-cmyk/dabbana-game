import {
  GROUND_H,
  GROUND_Y,
  H,
  LOOP,
  PILLAR_W,
  W,
  buildingPoints,
  diamond,
  drawHills,
  hash,
  mulberry,
  poly,
  rr,
  star8,
  wrap,
  type PillarView,
  type Theme,
  type View,
} from "../common";

// ─────────── "Cairo sunset": a housefly buzzing through a Cairo street ───────────

const PALETTES = [
  { wall: "#e6c795", wallD: "#c99f6a", trim: "#a06a3a", accent: "#2f8f83", glassA: "#ff6a4d", glassB: "#4cc38a" },
  { wall: "#e8a090", wallD: "#c8766a", trim: "#97493d", accent: "#2e6f9e", glassA: "#ffb13b", glassB: "#d85aa7" },
  { wall: "#a6d6c2", wallD: "#72ab97", trim: "#3f7a68", accent: "#c9473d", glassA: "#4aa8ff", glassB: "#ffbb3b" },
  { wall: "#adc7ec", wallD: "#7f9fd0", trim: "#4f6ea3", accent: "#e8a02c", glassA: "#ff5f6d", glassB: "#53d6a5" },
];
type Pal = (typeof PALETTES)[number];

const TENT_COLORS = ["#c8372d", "#e8b32f", "#1f8a8a", "#e8e0c8"];

function lanternPoints(x: number, tipY: number, baseY: number): number[][] {
  const w = PILLAR_W;
  const cx = x + w / 2;
  return [
    [cx - 8, baseY],
    [cx - 8, tipY - 74],
    [cx - 14, tipY - 70],
    [cx - 12, tipY - 62],
    [x + 3, tipY - 46],
    [x, tipY - 32],
    [x + 6, tipY - 16],
    [cx - 7, tipY - 6],
    [cx, tipY],
    [cx + 7, tipY - 6],
    [x + w - 6, tipY - 16],
    [x + w, tipY - 32],
    [x + w - 3, tipY - 46],
    [cx + 12, tipY - 62],
    [cx + 14, tipY - 70],
    [cx + 8, tipY - 74],
    [cx + 8, baseY],
  ];
}

interface Block {
  x: number;
  w: number;
  h: number;
  tone: number;
  roof: number;
  cols: number;
  rows: number;
  lit: boolean[];
}

export function createCairoTheme(): Theme {
  // static decoration (deterministic)
  const rnd = mulberry(11);
  const stars = Array.from({ length: 46 }, () => ({ x: rnd() * W, y: rnd() * 150, r: 0.5 + rnd() * 1.1, ph: rnd() * 6.28 }));
  const motes = Array.from({ length: 16 }, () => ({ x: rnd() * (W + 12), y: 180 + rnd() * (GROUND_Y - 220), ph: rnd() * 6.28, sp: 0.08 + rnd() * 0.2 }));
  const birds = Array.from({ length: 3 }, () => ({ x: rnd() * (W + 60), y: 150 + rnd() * 120, ph: rnd() * 6, sp: 0.25 + rnd() * 0.25 }));
  const r2 = mulberry(23);
  const blocks: Block[] = [];
  let cx0 = 0;
  while (cx0 < LOOP - 20) {
    const w = Math.min(34 + Math.floor(r2() * 28), LOOP - cx0);
    const h = 70 + Math.floor(r2() * 120);
    const cols = Math.max(1, Math.floor((w - 8) / 9));
    const rows = Math.max(1, Math.floor((h - 12) / 14));
    const lit: boolean[] = [];
    for (let i = 0; i < cols * rows; i++) lit.push(r2() < 0.3);
    blocks.push({ x: cx0, w, h, tone: Math.floor(r2() * 3), roof: Math.floor(r2() * 4), cols, rows, lit });
    cx0 += w + Math.floor(r2() * 3);
  }

  const minaret = (c: CanvasRenderingContext2D, x: number, base: number, h: number) => {
    c.fillRect(x - 4, base - h, 8, h);
    c.fillRect(x - 6.5, base - h * 0.7, 13, 3.5);
    c.fillRect(x - 5, base - h - 5, 10, 5);
    c.beginPath();
    c.moveTo(x - 5, base - h - 5);
    c.lineTo(x, base - h - 22);
    c.lineTo(x + 5, base - h - 5);
    c.closePath();
    c.fill();
    c.fillRect(x - 0.6, base - h - 30, 1.2, 9);
  };
  const dome = (c: CanvasRenderingContext2D, x: number, base: number, r: number) => {
    c.beginPath();
    c.arc(x, base, r, Math.PI, 0);
    c.closePath();
    c.fill();
    c.fillRect(x - 0.7, base - r - 9, 1.4, 9);
    c.beginPath();
    c.arc(x, base - r - 11, 2.6, 0, Math.PI * 2);
    c.fill();
  };

  const drawMosques = (c: CanvasRenderingContext2D, offset: number) => {
    const off = wrap(offset, LOOP);
    const base = GROUND_Y - 56;
    c.fillStyle = "#9a4e78";
    const items: [string, number, number][] = [
      ["m", 40, 96],
      ["d", 95, 24],
      ["m", 150, 84],
      ["m", 330, 112],
      ["d", 385, 18],
      ["m", 520, 100],
      ["d", 545, 28],
      ["m", 570, 100],
      ["d", 650, 16],
    ];
    for (const [k, wx, val] of items) {
      let sx = wrap(wx - off, LOOP);
      if (sx > LOOP - 60) sx -= LOOP;
      if (sx > W + 60) continue;
      if (k === "m") minaret(c, sx, base + 10, val);
      else {
        c.fillRect(sx - val - 8, base - 6, (val + 8) * 2, 30);
        dome(c, sx, base - 6, val);
      }
    }
    c.fillRect(-10, base + 8, W + 20, 60);
  };

  const drawBlocks = (c: CanvasRenderingContext2D, offset: number) => {
    const off = wrap(offset, LOOP);
    const tones = ["#4c2a5e", "#432452", "#57316a"];
    for (const b of blocks) {
      let sx = wrap(b.x - off, LOOP);
      if (sx > LOOP - 70) sx -= LOOP;
      if (sx > W + 10 || sx + b.w < -10) continue;
      const top = GROUND_Y - b.h;
      c.fillStyle = tones[b.tone];
      c.fillRect(sx, top, b.w, b.h + 4);
      if (b.roof === 0) c.fillRect(sx + 5, top - 8, 14, 8);
      else if (b.roof === 1) {
        c.beginPath();
        c.ellipse(sx + b.w - 12, top - 3, 7, 4, -0.5, 0, Math.PI * 2);
        c.fill();
      } else if (b.roof === 2) {
        // TV antenna – V shape (not cross)
        c.fillRect(sx + b.w / 2 - 0.75, top - 18, 1.5, 18);
        c.beginPath();
        c.moveTo(sx + b.w / 2, top - 18);
        c.lineTo(sx + b.w / 2 - 7, top - 28);
        c.moveTo(sx + b.w / 2, top - 18);
        c.lineTo(sx + b.w / 2 + 7, top - 28);
        c.lineWidth = 1.5;
        c.strokeStyle = "#4a4d5a";
        c.stroke();
      }
      for (let r = 0; r < b.rows; r++) {
        for (let k = 0; k < b.cols; k++) {
          const lit = b.lit[r * b.cols + k];
          c.fillStyle = lit ? "rgba(255,210,120,0.9)" : "rgba(25,10,40,0.45)";
          c.fillRect(sx + 5 + k * 9, top + 8 + r * 14, 5, 7);
        }
      }
    }
    const cols = ["#e8453c", "#f2b632", "#2fa86a", "#2f7fd1", "#f4efe0"];
    for (let k = 0; k < 6; k++) {
      let sx = wrap(k * 120 + 10 - off, LOOP);
      if (sx > LOOP - 130) sx -= LOOP;
      if (sx > W + 10) continue;
      const y0 = GROUND_Y - 150 - (k % 2) * 22;
      const ex = sx + 120;
      const ey = y0 + (k % 2 ? -8 : 8);
      const cy = (y0 + ey) / 2 + 26;
      c.strokeStyle = "rgba(40,15,50,0.7)";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(sx, y0);
      c.quadraticCurveTo((sx + ex) / 2, cy, ex, ey);
      c.stroke();
      for (let i = 1; i < 10; i++) {
        const u = i / 10;
        const bx = (1 - u) * (1 - u) * sx + 2 * (1 - u) * u * ((sx + ex) / 2) + u * u * ex;
        const by = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * ey;
        c.fillStyle = cols[(i + k) % cols.length];
        c.beginPath();
        c.moveTo(bx - 4.5, by);
        c.lineTo(bx + 4.5, by);
        c.lineTo(bx, by + 10);
        c.closePath();
        c.fill();
      }
    }
  };

  const drawWindow = (c: CanvasRenderingContext2D, x: number, y: number, kind: number, pal: Pal) => {
    const w = 16;
    const h = 22;
    c.fillStyle = pal.trim;
    c.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
    if (kind === 2) {
      c.fillStyle = pal.accent;
      c.fillRect(x, y, w, h);
      c.strokeStyle = "rgba(0,0,0,0.3)";
      c.lineWidth = 1;
      c.beginPath();
      for (let k = 3; k < h; k += 3.5) {
        c.moveTo(x, y + k);
        c.lineTo(x + w, y + k);
      }
      c.moveTo(x + w / 2, y);
      c.lineTo(x + w / 2, y + h);
      c.stroke();
      return;
    }
    const lit = kind === 0 || kind === 3 || kind === 5;
    const g = c.createLinearGradient(0, y, 0, y + h);
    if (kind === 5) {
      g.addColorStop(0, "#b6dcff");
      g.addColorStop(1, "#5c93d6");
    } else if (lit) {
      g.addColorStop(0, "#fff0a8");
      g.addColorStop(1, "#ffb85a");
    } else {
      g.addColorStop(0, "#3a4468");
      g.addColorStop(1, "#1f2540");
    }
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
    c.fillStyle = "rgba(255,255,255,0.2)";
    c.beginPath();
    c.moveTo(x + 2, y + h);
    c.lineTo(x + 8, y);
    c.lineTo(x + 11, y);
    c.lineTo(x + 5, y + h);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(60,30,40,0.7)";
    c.fillRect(x + w / 2 - 0.5, y, 1, h);
    if (kind === 0) {
      c.fillStyle = "rgba(190,60,60,0.55)";
      c.fillRect(x, y, 4, h * 0.7);
      c.fillRect(x + w - 4, y, 4, h * 0.7);
    } else if (kind === 3) {
      c.fillStyle = "#f2f2f4";
      c.fillRect(x + 6, y + 13, 13, 8);
      c.fillStyle = "rgba(0,0,0,0.3)";
      for (let k = 0; k < 4; k++) c.fillRect(x + 8, y + 15 + k * 1.6, 9, 0.8);
    } else if (kind === 4) {
      c.strokeStyle = "#3a2a2a";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x - 2, y + 5);
      c.lineTo(x + w + 2, y + 5);
      c.stroke();
      const cl = ["#e8453c", "#f4efe0", "#2f7fd1"];
      for (let k = 0; k < 3; k++) {
        c.fillStyle = cl[k];
        c.fillRect(x + 1 + k * 5, y + 5, 4, 8 + (k % 2) * 3);
      }
    }
  };

  const drawBuilding = (c: CanvasRenderingContext2D, p: PillarView, tipY: number, baseY: number, pal: Pal) => {
    const x = p.x;
    const w = PILLAR_W;
    const roof = tipY + 16;
    const wg = c.createLinearGradient(x, 0, x + w, 0);
    wg.addColorStop(0, pal.wall);
    wg.addColorStop(0.65, pal.wall);
    wg.addColorStop(1, pal.wallD);
    c.fillStyle = wg;
    c.fillRect(x, roof, w, baseY - roof);
    const dg = c.createLinearGradient(0, roof, 0, baseY);
    dg.addColorStop(0, "rgba(40,15,50,0)");
    dg.addColorStop(1, "rgba(40,15,50,0.4)");
    c.fillStyle = dg;
    c.fillRect(x, roof, w, baseY - roof);
    c.fillStyle = pal.trim;
    c.fillRect(x, roof, w, 6);
    c.fillStyle = "rgba(255,255,255,0.28)";
    c.fillRect(x, roof, w, 2);

    const tx = x + 0.12 * w;
    const tw = 0.38 * w;
    const tg = c.createLinearGradient(tx, 0, tx + tw, 0);
    tg.addColorStop(0, "#4a4d5a");
    tg.addColorStop(0.4, "#7b7f90");
    tg.addColorStop(1, "#33353f");
    c.fillStyle = tg;
    rr(c, tx, tipY, tw, 17, 4);
    c.fill();
    c.fillStyle = "rgba(0,0,0,0.3)";
    c.fillRect(tx, tipY + 9, tw, 1.5);
    const dx = x + 0.75 * w;
    c.fillStyle = "#f1f1f6";
    c.beginPath();
    c.ellipse(dx, tipY + 12, 8, 5, -0.4, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#555";
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(dx, tipY + 12);
    c.lineTo(dx + 4, tipY + 6);
    c.stroke();

    let row = 0;
    for (let y0 = roof + 16; y0 + 24 < baseY - 4; y0 += 38, row++) {
      for (let col = 0; col < 2; col++) {
        const wx = x + 9 + col * 30;
        const kind = hash(p.id * 31 + row * 7 + col * 13) % 6;
        drawWindow(c, wx, y0, kind, pal);
        if ((hash(p.id * 17 + row * 5 + col) & 3) === 0) {
          c.fillStyle = pal.trim;
          c.fillRect(wx - 3, y0 + 23, 22, 3);
          c.strokeStyle = "rgba(60,30,40,0.55)";
          c.lineWidth = 1;
          c.beginPath();
          for (let k = 0; k < 6; k++) {
            c.moveTo(wx - 2 + k * 4, y0 + 23);
            c.lineTo(wx - 2 + k * 4, y0 + 15);
          }
          c.moveTo(wx - 3, y0 + 15);
          c.lineTo(wx + 19, y0 + 15);
          c.stroke();
        }
      }
    }
    c.save();
    poly(c, buildingPoints(x, tipY, baseY));
    c.strokeStyle = "rgba(48,18,56,0.7)";
    c.lineWidth = 1.6;
    c.lineJoin = "round";
    c.stroke();
    c.restore();
  };

  const drawLantern = (c: CanvasRenderingContext2D, x: number, tipY: number, pal: Pal) => {
    const w = PILLAR_W;
    const cx = x + w / 2;
    const topEnd = tipY - 74;
    if (topEnd > -6) {
      c.save();
      c.beginPath();
      c.rect(cx - 8, -6, 16, topEnd + 6);
      c.clip();
      c.fillStyle = "#1d2b4f";
      c.fillRect(cx - 8, -6, 16, topEnd + 6);
      for (let y = -6, i = 0; y < topEnd; y += 16, i++) {
        c.fillStyle = TENT_COLORS[i % 3];
        diamond(c, cx, y + 8, 7.5);
        c.fill();
        c.fillStyle = "rgba(255,246,216,0.9)";
        diamond(c, cx, y + 8, 2.6);
        c.fill();
      }
      c.fillStyle = "rgba(0,0,0,0.22)";
      c.fillRect(cx + 4, -6, 4, topEnd + 6);
      c.restore();
    }
    const pts = lanternPoints(x, tipY, -6);
    c.save();
    poly(c, pts.slice(1, 16));
    const bg = c.createLinearGradient(x, 0, x + w, 0);
    bg.addColorStop(0, "#8a5214");
    bg.addColorStop(0.45, "#e2a23b");
    bg.addColorStop(1, "#8a5214");
    c.fillStyle = bg;
    c.fill();
    c.clip();
    const glassTop = tipY - 58;
    const glassH = 40;
    c.fillStyle = pal.glassA;
    c.fillRect(x + 7, glassTop, cx - 10 - (x + 7), glassH);
    c.fillStyle = pal.glassB;
    c.fillRect(cx + 10, glassTop, x + w - 7 - (cx + 10), glassH);
    const cg = c.createLinearGradient(0, glassTop, 0, glassTop + glassH);
    cg.addColorStop(0, "#fff7c4");
    cg.addColorStop(1, "#ffb637");
    c.fillStyle = cg;
    c.fillRect(cx - 9, glassTop - 2, 18, glassH + 6);
    c.fillStyle = "rgba(255,255,255,0.45)";
    c.fillRect(cx - 5, glassTop + 4, 3, 14);
    c.fillStyle = "#c98a26";
    c.fillRect(x, glassTop - 5, w, 4);
    c.fillRect(x, glassTop + glassH + 1, w, 4);
    c.fillRect(cx - 10.5, glassTop - 2, 2, glassH + 6);
    c.fillRect(cx + 8.5, glassTop - 2, 2, glassH + 6);
    c.fillStyle = "rgba(160,70,20,0.65)";
    star8(c, cx, glassTop + glassH / 2 + 2, 6);
    c.fill();
    c.restore();
    c.fillStyle = "#c98a26";
    c.beginPath();
    c.ellipse(cx, tipY - 72, 11, 5, 0, Math.PI, 0);
    c.fill();
    c.fillStyle = "#e2a23b";
    c.beginPath();
    c.arc(cx, tipY - 3, 3.6, 0, Math.PI * 2);
    c.fill();
    poly(c, pts);
    c.strokeStyle = "rgba(60,25,20,0.75)";
    c.lineWidth = 1.5;
    c.lineJoin = "round";
    c.stroke();
  };

  const wheel = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    c.fillStyle = "#14131a";
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#9a9aa6";
    c.beginPath();
    c.arc(x, y, r * 0.45, 0, Math.PI * 2);
    c.fill();
  };

  const drawMicrobus = (c: CanvasRenderingContext2D, x: number, yb: number) => {
    c.fillStyle = "rgba(0,0,0,0.3)";
    c.beginPath();
    c.ellipse(x + 32, yb + 1, 34, 3.5, 0, 0, Math.PI * 2);
    c.fill();
    rr(c, x, yb - 30, 64, 26, 6);
    c.fillStyle = "#f4f1e8";
    c.fill();
    c.fillStyle = "#e8792c";
    c.fillRect(x + 1, yb - 13, 62, 3.5);
    c.fillStyle = "#31446b";
    rr(c, x + 4, yb - 27, 54, 10, 3);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.3)";
    for (let k = 0; k < 4; k++) c.fillRect(x + 17 + k * 13, yb - 27, 1.6, 10);
    c.fillStyle = "#cfcac0";
    c.fillRect(x + 6, yb - 33, 50, 2);
    wheel(c, x + 14, yb - 3, 6.5);
    wheel(c, x + 50, yb - 3, 6.5);
    c.fillStyle = "#ffe07a";
    c.fillRect(x - 0.5, yb - 12, 3, 4);
    c.fillStyle = "#e8453c";
    c.fillRect(x + 62, yb - 12, 2.5, 4);
    c.save();
    c.globalCompositeOperation = "lighter";
    const hg = c.createRadialGradient(x, yb - 10, 0, x, yb - 10, 14);
    hg.addColorStop(0, "rgba(255,220,120,0.6)");
    hg.addColorStop(1, "rgba(255,220,120,0)");
    c.fillStyle = hg;
    c.fillRect(x - 14, yb - 24, 28, 28);
    c.restore();
  };

  const drawTukTuk = (c: CanvasRenderingContext2D, x: number, yb: number) => {
    c.fillStyle = "rgba(0,0,0,0.3)";
    c.beginPath();
    c.ellipse(x + 18, yb + 1, 22, 3, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#1f2128";
    c.beginPath();
    c.moveTo(x + 2, yb - 16);
    c.lineTo(x + 5, yb - 28);
    c.lineTo(x + 25, yb - 28);
    c.lineTo(x + 29, yb - 16);
    c.closePath();
    c.fill();
    c.fillStyle = "#9bd4e8";
    c.beginPath();
    c.moveTo(x + 22, yb - 17);
    c.lineTo(x + 25, yb - 26);
    c.lineTo(x + 28, yb - 17);
    c.closePath();
    c.fill();
    rr(c, x, yb - 17, 32, 12, 4);
    c.fillStyle = "#1f8a8a";
    c.fill();
    c.fillStyle = "#f2b632";
    c.fillRect(x + 2, yb - 11, 28, 2);
    wheel(c, x + 6, yb - 3, 5);
    wheel(c, x + 12, yb - 3, 5);
    wheel(c, x + 30, yb - 3, 4.5);
    c.fillStyle = "#ffe07a";
    c.fillRect(x + 31, yb - 14, 3, 3);
  };

  const flyWing = (c: CanvasRenderingContext2D, ang: number, alpha: number) => {
    c.save();
    c.translate(-1, -6);
    c.rotate(ang);
    c.beginPath();
    c.ellipse(-13, 0, 15, 5.4, 0, 0, Math.PI * 2);
    c.fillStyle = `rgba(214,232,255,${alpha})`;
    c.fill();
    c.lineWidth = 0.9;
    c.strokeStyle = `rgba(255,255,255,${Math.min(1, alpha + 0.3)})`;
    c.stroke();
    c.strokeStyle = `rgba(110,130,170,${alpha + 0.1})`;
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(-1, 0);
    c.lineTo(-26, -1);
    c.moveTo(-6, 0);
    c.quadraticCurveTo(-16, 3, -24, 2);
    c.moveTo(-6, 0);
    c.quadraticCurveTo(-14, -3, -22, -3);
    c.stroke();
    c.restore();
  };

  return {
    id: "cairo",
    label: "قاهرة الغروب",
    blurb: "عمارات وفوانيس رمضان وأهرامات",
    title: ["الدبّانة", "الطيّارة"],
    subtitle: "مغامرة في شوارع مصر",
    overTitle: "وقعت الدبانة!",
    cheers: ["برافو!", "عاش يا ريّس!", "حلو كده!", "كمّل!"],
    trail: "255,245,225",
    death: ["255,240,200", "255,120,100", "255,210,110", "200,220,255"],
    additive: true,
    sound: "buzz",
    ui: {
      t0: "#fff6c2",
      t1: "#ffa83d",
      stroke: "#4a1a3a",
      glow: "rgba(255,190,110,0.7)",
      p0: "#3a1d57",
      p1: "#1a0d38",
      border: "rgba(255,214,140,0.6)",
      band: true,
    },

    background(v: View) {
      const c = v.c;
      const g = c.createLinearGradient(0, 0, 0, GROUND_Y);
      g.addColorStop(0, "#1d2a5e");
      g.addColorStop(0.32, "#5b4a9c");
      g.addColorStop(0.58, "#e0728a");
      g.addColorStop(0.82, "#ffa95a");
      g.addColorStop(1, "#ffd98a");
      c.fillStyle = g;
      c.fillRect(-20, -20, W + 40, GROUND_Y + 40);

      for (const s of stars) {
        const sx = wrap(s.x - v.bg * 0.02, W);
        const a = (0.35 + 0.3 * Math.sin(v.t * 0.04 + s.ph)) * (1 - s.y / 160);
        c.fillStyle = `rgba(255,248,230,${Math.max(0, a)})`;
        c.beginPath();
        c.arc(sx, s.y, s.r, 0, Math.PI * 2);
        c.fill();
      }

      const SX = 280;
      const SY = 345;
      c.save();
      c.globalCompositeOperation = "lighter";
      const sg = c.createRadialGradient(SX, SY, 10, SX, SY, 150);
      sg.addColorStop(0, "rgba(255,190,100,0.55)");
      sg.addColorStop(1, "rgba(255,150,80,0)");
      c.fillStyle = sg;
      c.fillRect(SX - 160, SY - 160, 320, 320);
      c.restore();
      const sd = c.createRadialGradient(SX, SY - 6, 4, SX, SY, 40);
      sd.addColorStop(0, "#fffbe0");
      sd.addColorStop(1, "#ffc15a");
      c.fillStyle = sd;
      c.beginPath();
      c.arc(SX, SY, 36, 0, Math.PI * 2);
      c.fill();

      c.save();
      c.strokeStyle = "rgba(58,25,70,0.75)";
      c.lineWidth = 1.7;
      c.lineCap = "round";
      for (const b of birds) {
        const bx = wrap(b.x - v.bg * 0.12 - v.t * b.sp, W + 60) - 30;
        const by = b.y + Math.sin(v.t * 0.015 + b.ph) * 6;
        const fl = Math.sin(v.t * 0.12 + b.ph) * 3.5;
        c.beginPath();
        c.moveTo(bx - 8, by - fl * 0.4);
        c.quadraticCurveTo(bx - 4, by - 4 - fl, bx, by);
        c.quadraticCurveTo(bx + 4, by - 4 - fl, bx + 8, by - fl * 0.4);
        c.stroke();
      }
      c.restore();

      const pOff = v.bg * 0.04;
      drawHills(c, pOff, GROUND_Y - 112, 7, "#d07a86", 2.2);
      for (const [wx, hh, hw] of [
        [120, 96, 84],
        [255, 64, 58],
        [335, 42, 40],
      ]) {
        let sx = wrap(wx - pOff, LOOP);
        if (sx > LOOP - 100) sx -= LOOP;
        if (sx > W + 100) continue;
        const base = GROUND_Y - 108;
        c.fillStyle = "#c2667c";
        poly(c, [
          [sx, base - hh],
          [sx - hw, base + 6],
          [sx + hw, base + 6],
        ]);
        c.fill();
        c.fillStyle = "#e58f8c";
        poly(c, [
          [sx, base - hh],
          [sx + hw, base + 6],
          [sx + 4, base + 6],
        ]);
        c.fill();
      }

      drawMosques(c, v.bg * 0.12);

      c.save();
      c.fillStyle = "rgba(255,170,150,0.1)";
      for (let i = 0; i < 4; i++) {
        const mx = wrap(i * 170 - v.bg * 0.1, W + 240) - 120;
        c.beginPath();
        c.ellipse(mx, 300 + i * 40, 110, 12, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();

      drawBlocks(c, v.bg * 0.3);

      c.save();
      c.globalCompositeOperation = "lighter";
      for (const f of motes) {
        const mx = wrap(f.x - (v.t * f.sp + v.bg * 0.08), W + 12) - 6;
        const my = f.y + Math.sin(v.t * 0.02 + f.ph) * 7;
        const a = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(v.t * 0.05 + f.ph));
        const fg = c.createRadialGradient(mx, my, 0, mx, my, 6);
        fg.addColorStop(0, `rgba(255,236,170,${a})`);
        fg.addColorStop(1, "rgba(255,236,170,0)");
        c.fillStyle = fg;
        c.fillRect(mx - 6, my - 6, 12, 12);
      }
      c.restore();
    },

    pillar(v: View, p: PillarView) {
      const c = v.c;
      const pal = PALETTES[p.pal % PALETTES.length];
      const bottomTip = p.gapY + p.gap / 2;
      const topTip = p.gapY - p.gap / 2;
      drawBuilding(c, p, bottomTip, GROUND_Y + 4, pal);
      drawLantern(c, p.x, topTip, pal);
      const pulse = 0.75 + 0.25 * Math.sin(v.t * 0.07);
      c.save();
      c.globalCompositeOperation = "lighter";
      const lx = p.x + PILLAR_W / 2;
      const ly = topTip - 34;
      const g = c.createRadialGradient(lx, ly, 0, lx, ly, 62);
      g.addColorStop(0, `rgba(255,190,90,${0.5 * pulse})`);
      g.addColorStop(1, "rgba(255,150,60,0)");
      c.fillStyle = g;
      c.fillRect(lx - 62, ly - 62, 124, 124);
      c.restore();
    },

    ground(v: View) {
      const c = v.c;
      const g = c.createLinearGradient(0, GROUND_Y, 0, H);
      g.addColorStop(0, "#44414d");
      g.addColorStop(1, "#1d1b26");
      c.fillStyle = g;
      c.fillRect(-20, GROUND_Y, W + 40, GROUND_H + 20);
      c.fillStyle = "#cbbfb2";
      c.fillRect(-20, GROUND_Y, W + 40, 11);
      c.fillStyle = "rgba(255,255,255,0.45)";
      c.fillRect(-20, GROUND_Y, W + 40, 2);
      c.strokeStyle = "rgba(90,70,60,0.35)";
      c.lineWidth = 1;
      const ts = v.bg % 26;
      c.beginPath();
      for (let x = -26 - ts; x < W + 26; x += 26) {
        c.moveTo(x, GROUND_Y + 2);
        c.lineTo(x - 6, GROUND_Y + 11);
      }
      c.stroke();
      const cs = v.bg % 36;
      for (let x = -36 - cs, i = 0; x < W + 36; x += 18, i++) {
        c.fillStyle = i % 2 ? "#f2c230" : "#1f1d24";
        c.fillRect(x, GROUND_Y + 11, 18, 5);
      }
      c.fillStyle = "rgba(246,240,216,0.75)";
      const ds = v.bg % 44;
      for (let x = -44 - ds; x < W + 44; x += 44) c.fillRect(x, GROUND_Y + 50, 24, 3);
      c.fillStyle = "rgba(255,255,255,0.06)";
      const ss = v.bg % 60;
      for (let x = -60 - ss; x < W + 60; x += 30) {
        c.fillRect(x + 7, GROUND_Y + 28, 3, 2);
        c.fillRect(x + 21, GROUND_Y + 66, 4, 2);
      }
      drawMicrobus(c, wrap(520 - v.bg * 1.55, 780) - 110, GROUND_Y + 44);
      drawTukTuk(c, wrap(140 - v.bg * 0.7, 640) - 80, GROUND_Y + 80);
    },

    character(v: View, x: number, y: number, rot: number, phase: number, dead: boolean) {
      const c = v.c;
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      const f = Math.sin(phase);
      const ang = 0.5 + f * 0.5;
      flyWing(c, ang + 0.15, dead ? 0.35 : 0.3);
      if (!dead) flyWing(c, ang - 0.35, 0.12);
      c.strokeStyle = "#1f1f25";
      c.lineWidth = 1.3;
      c.lineCap = "round";
      c.lineJoin = "round";
      const sw = dead ? 0 : Math.sin(v.t * 0.3);
      for (let i = 0; i < 3; i++) {
        const lx = -6 + i * 5.5;
        c.beginPath();
        c.moveTo(lx, 6);
        c.lineTo(lx + (i - 1) * 3 - 1.5, 11 + sw * (i % 2 ? 1 : -1));
        c.lineTo(lx + (i - 1) * 6 - 3.5, 15.5 + sw * (i % 2 ? -1 : 1));
        c.stroke();
      }
      const ag = c.createRadialGradient(-12, -1, 1, -10, 3, 11);
      ag.addColorStop(0, "#5b5b68");
      ag.addColorStop(1, "#1a1a20");
      c.fillStyle = ag;
      c.beginPath();
      c.ellipse(-10, 3, 10, 7.5, 0.12, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(160,160,180,0.45)";
      c.lineWidth = 1;
      c.beginPath();
      c.arc(-10, 3, 6.5, 2.3, 4.0);
      c.stroke();
      c.beginPath();
      c.arc(-6, 3, 7, 2.4, 3.9);
      c.stroke();
      c.fillStyle = "rgba(255,255,255,0.28)";
      c.beginPath();
      c.ellipse(-12, -1.5, 4.5, 1.6, -0.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#33333b";
      c.beginPath();
      c.ellipse(0, 0, 10, 8, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#9696a4";
      c.lineWidth = 1.2;
      c.beginPath();
      for (let i = 0; i < 3; i++) {
        c.moveTo(-5 + i * 3.8, -7.2 + Math.abs(i - 1) * 0.8);
        c.lineTo(-4.2 + i * 3.8, -0.5);
      }
      c.stroke();
      c.fillStyle = "#2a2a31";
      c.beginPath();
      c.arc(10, 0.5, 6.6, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#7a5636";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(15, 3.5);
      c.lineTo(19, 6.5);
      c.lineTo(17.6, 8.6);
      c.stroke();
      const eg = c.createRadialGradient(10.5, -4.5, 0.5, 11.5, -2.5, 7);
      eg.addColorStop(0, "#ff8a70");
      eg.addColorStop(0.5, "#e02a2f");
      eg.addColorStop(1, "#7d0b1a");
      c.fillStyle = eg;
      c.beginPath();
      c.ellipse(11.5, -2.5, 5.6, 6.2, 0.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "rgba(90,0,15,0.5)";
      for (let gy = -6; gy <= 1; gy += 2.6) {
        for (let gx = 8; gx <= 15; gx += 2.6) {
          if ((gx - 11.5) ** 2 / 28 + (gy + 2.5) ** 2 / 34 < 0.85) {
            c.beginPath();
            c.arc(gx, gy, 0.55, 0, Math.PI * 2);
            c.fill();
          }
        }
      }
      c.fillStyle = "rgba(255,255,255,0.9)";
      c.beginPath();
      c.ellipse(13.4, -5.2, 1.7, 1.2, -0.5, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(9.8, -0.6, 0.8, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#1f1f25";
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(14, -6);
      c.quadraticCurveTo(17, -10, 20, -9);
      c.stroke();
      flyWing(c, ang, dead ? 0.4 : 0.5);
      if (!dead) flyWing(c, ang + 0.4, 0.14);
      c.restore();
    },

    hit(p: PillarView) {
      return {
        bottom: buildingPoints(p.x, p.gapY + p.gap / 2, GROUND_Y + 4),
        top: lanternPoints(p.x, p.gapY - p.gap / 2, -6),
      };
    },
  };
}
