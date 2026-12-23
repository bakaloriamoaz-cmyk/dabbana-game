import {
  GROUND_H,
  GROUND_Y,
  H,
  LOOP,
  PILLAR_W,
  W,
  buildingPoints,
  hash,
  mulberry,
  poly,
  rr,
  smoothPoly,
  wrap,
  type PillarView,
  type Theme,
  type View,
} from "../common";

// ─────────── "El-Dabbana El-Ghatita": a loud street-comedy caricature ───────────
// Original characters in the spirit of Egyptian popular caricature:
// baladi ladies, sleepy-eyed street lads, coffee-house regulars, slippers.

const OUT = "#2b1710";
const COLS = ["#ff7aa8", "#3fd0c9", "#ffd23f", "#ff9a3d", "#9b6bff", "#7bd45a"];
const PALS = [
  { a: "#ff7aa8", b: "#ffd23f", shoe: "#2f7fd1", shoeD: "#1d4f8f" },
  { a: "#3fd0c9", b: "#ff9a3d", shoe: "#e8453c", shoeD: "#9a2a22" },
  { a: "#ffd23f", b: "#9b6bff", shoe: "#3fbf6a", shoeD: "#237a41" },
  { a: "#ff9a3d", b: "#3fd0c9", shoe: "#ffb13b", shoeD: "#b0701a" },
];
const CHAIRS = [
  ["#e8453c", "#a52a22"],
  ["#2f7fd1", "#1d4f8f"],
  ["#f4efe0", "#bdb39a"],
  ["#3fbf6a", "#237a41"],
];
const SKINS = ["#f0b890", "#e6a77a", "#d99a6c"];
const SCARVES = ["#ffd23f", "#3fd0c9", "#9b6bff", "#ff7aa8"];
const SHIRTS = ["#e8453c", "#3fbf6a", "#9b6bff", "#ffb13b"];

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

const outline = (c: CanvasRenderingContext2D, lw = 3) => {
  c.lineWidth = lw;
  c.strokeStyle = OUT;
  c.lineJoin = "round";
  c.lineCap = "round";
  c.stroke();
};

// ── obstacle kinds ──
const bottomKind = (id: number) => hash(id * 7 + 3) % 4; // 0 lady, 1 lad, 2 chairs, 3 eyed building
const topKind = (id: number) => hash(id * 5 + 1) % 2; // 0 rope slipper, 1 slipper held by an arm

function chairPoints(x: number, tipY: number, baseY: number): number[][] {
  const w = PILLAR_W;
  return [
    [x, baseY],
    [x, tipY + 12],
    [x + 6, tipY + 12],
    [x + 10, tipY],
    [x + w - 10, tipY],
    [x + w - 6, tipY + 12],
    [x + w, tipY + 12],
    [x + w, baseY],
  ];
}

/** A baladi lady with her fists on her hips. tipY = top of her head scarf. */
function ladyPoints(x: number, tipY: number, baseY: number): number[][] {
  const cx = x + 32;
  return [
    [x + 2, baseY],
    [x + 2, tipY + 66],
    [x, tipY + 56],
    [x + 8, tipY + 44],
    [x + 14, tipY + 37],
    [cx - 18, tipY + 33],
    [cx - 22, tipY + 20],
    [cx - 18, tipY + 6],
    [cx, tipY],
    [cx + 18, tipY + 6],
    [cx + 22, tipY + 20],
    [cx + 18, tipY + 33],
    [x + 50, tipY + 37],
    [x + 56, tipY + 44],
    [x + 64, tipY + 56],
    [x + 62, tipY + 66],
    [x + 62, baseY],
  ];
}

/** A sleepy-eyed street lad with a gelled quiff. tipY = top of the hair. */
function ladPoints(x: number, tipY: number, baseY: number): number[][] {
  const cx = x + 32;
  return [
    [x + 5, baseY],
    [x + 5, tipY + 42],
    [x + 8, tipY + 35],
    [cx - 14, tipY + 32],
    [cx - 16, tipY + 20],
    [cx - 14, tipY + 6],
    [cx - 6, tipY - 1],
    [cx + 8, tipY],
    [cx + 16, tipY + 8],
    [cx + 16, tipY + 20],
    [cx + 14, tipY + 32],
    [x + 56, tipY + 35],
    [x + 59, tipY + 42],
    [x + 59, baseY],
  ];
}

/** Giant flip-flop. arm=true: held by a fat arm instead of a rope. tipY = lowest point of the sole. */
function slipperPoints(x: number, tipY: number, baseY: number, arm: boolean): number[][] {
  const cx = x + PILLAR_W / 2;
  const hw = arm ? 11 : 3;
  return [
    [cx - hw, baseY],
    [cx - hw, tipY - 96],
    [cx - 10, tipY - 94],
    [cx - 22, tipY - 86],
    [cx - 27, tipY - 72],
    [cx - 27, tipY - 56],
    [cx - 21, tipY - 42],
    [cx - 19, tipY - 30],
    [cx - 22, tipY - 16],
    [cx - 14, tipY - 3],
    [cx, tipY],
    [cx + 14, tipY - 3],
    [cx + 22, tipY - 16],
    [cx + 19, tipY - 30],
    [cx + 21, tipY - 42],
    [cx + 27, tipY - 56],
    [cx + 27, tipY - 72],
    [cx + 22, tipY - 86],
    [cx + 10, tipY - 94],
    [cx + hw, tipY - 96],
    [cx + hw, baseY],
  ];
}

interface Blk {
  x: number;
  w: number;
  h: number;
  col: number;
  j: number[];
  roof: number;
  cols: number;
  rows: number;
  lit: number[];
}

// ── characters (drawn in absolute coords; reused big for obstacles, small for the street) ──

function ladyFigure(c: CanvasRenderingContext2D, t: number, lx: number, ly: number, x: number, tipY: number, baseY: number, kind: number) {
  const cx = x + 32;
  const floral = kind % 2 === 1;
  const robe = floral ? "#ff4f9a" : "#2b2233";
  const skin = SKINS[kind % 3];
  const scarf = SCARVES[kind % 4];
  const pts = ladyPoints(x, tipY, baseY);

  // robe (melaya laf or floral galabeya)
  poly(c, pts);
  c.fillStyle = robe;
  c.fill();
  c.save();
  c.clip();
  if (floral) {
    for (let fy = tipY + 56, r = 0; fy < baseY + 20; fy += 20, r++) {
      for (const fx of [x + 14 + (r % 2) * 14, x + 40 + (r % 2) * -10, x + 60 - (r % 2) * 40]) {
        c.fillStyle = "#fff6b0";
        for (let k = 0; k < 5; k++) {
          const a = (k * Math.PI * 2) / 5;
          c.beginPath();
          c.arc(fx + Math.cos(a) * 3, fy + Math.sin(a) * 3, 2.2, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = "#ff9a3d";
        c.beginPath();
        c.arc(fx, fy, 1.8, 0, Math.PI * 2);
        c.fill();
      }
    }
  } else {
    c.fillStyle = "#ff4f9a";
    c.fillRect(cx - 2.5, tipY + 46, 5, baseY - tipY);
    c.fillStyle = "#ffe27a";
    for (let sy = tipY + 52; sy < baseY; sy += 12) c.fillRect(cx - 1, sy, 2, 2);
    c.fillStyle = "rgba(255,255,255,0.11)";
    c.beginPath();
    c.ellipse(cx - 14, tipY + 90, 9, 30, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  poly(c, pts);
  outline(c, 3.2);

  // arms (fists on hips) + hands
  const arm = (sx: number, ex: number, hx: number) => {
    c.beginPath();
    c.moveTo(sx, tipY + 40);
    c.lineTo(ex, tipY + 58);
    c.lineTo(hx, tipY + 80);
    c.strokeStyle = OUT;
    c.lineWidth = 14;
    c.stroke();
    c.strokeStyle = robe;
    c.lineWidth = 9.5;
    c.stroke();
    c.beginPath();
    c.arc(hx, tipY + 80, 6.4, 0, Math.PI * 2);
    c.fillStyle = skin;
    c.fill();
    outline(c, 2.2);
  };
  arm(x + 15, x + 4, x + 19);
  arm(x + 49, x + 60, x + 45);

  // gold chain + pendant
  c.beginPath();
  c.moveTo(cx - 13, tipY + 33);
  c.quadraticCurveTo(cx, tipY + 56, cx + 13, tipY + 33);
  c.strokeStyle = OUT;
  c.lineWidth = 5.5;
  c.stroke();
  c.strokeStyle = "#ffd23f";
  c.lineWidth = 3;
  c.stroke();
  c.beginPath();
  c.arc(cx, tipY + 50, 4.2, 0, Math.PI * 2);
  c.fillStyle = "#ffd23f";
  c.fill();
  outline(c, 1.8);

  // head scarf
  smoothPoly(c, [
    [cx - 18, tipY + 6],
    [cx, tipY],
    [cx + 18, tipY + 6],
    [cx + 23, tipY + 22],
    [cx + 27, tipY + 38],
    [cx, tipY + 43],
    [cx - 27, tipY + 38],
    [cx - 23, tipY + 22],
  ]);
  c.fillStyle = scarf;
  c.fill();
  outline(c, 3);
  c.fillStyle = "rgba(255,255,255,0.85)";
  for (const [dx, dy] of [
    [-12, 6],
    [0, 3],
    [12, 6],
    [-20, 22],
    [20, 22],
    [-23, 34],
    [23, 34],
    [0, 39],
  ]) {
    c.beginPath();
    c.arc(cx + dx, tipY + dy, 1.8, 0, Math.PI * 2);
    c.fill();
  }

  // face
  c.beginPath();
  c.ellipse(cx, tipY + 21, 13.5, 14.5, 0, 0, Math.PI * 2);
  c.fillStyle = skin;
  c.fill();
  outline(c, 2.6);
  c.fillStyle = "rgba(255,80,100,0.5)";
  c.beginPath();
  c.arc(cx - 9, tipY + 25, 3.4, 0, Math.PI * 2);
  c.arc(cx + 9, tipY + 25, 3.4, 0, Math.PI * 2);
  c.fill();
  // furious brows
  c.beginPath();
  c.moveTo(cx - 12, tipY + 9);
  c.lineTo(cx - 2, tipY + 14);
  c.moveTo(cx + 12, tipY + 9);
  c.lineTo(cx + 2, tipY + 14);
  c.strokeStyle = OUT;
  c.lineWidth = 3.8;
  c.stroke();
  // eyes that follow the fly
  for (const ex of [cx - 6.5, cx + 6.5]) {
    c.beginPath();
    c.arc(ex, tipY + 18, 4.4, 0, Math.PI * 2);
    c.fillStyle = "#fff";
    c.fill();
    outline(c, 1.8);
    c.beginPath();
    c.arc(ex + lx * 2, tipY + 18 + ly * 2, 2, 0, Math.PI * 2);
    c.fillStyle = "#16100c";
    c.fill();
  }
  // nose
  c.beginPath();
  c.arc(cx, tipY + 23, 3.2, 0, Math.PI * 2);
  c.fillStyle = "rgba(200,110,80,0.9)";
  c.fill();
  outline(c, 1.6);
  // mouth: shouting
  const shout = 4.6 + Math.sin(t * 0.3) * 1.3;
  c.beginPath();
  c.ellipse(cx, tipY + 31, 7, shout, 0, 0, Math.PI * 2);
  c.fillStyle = "#7a1020";
  c.fill();
  outline(c, 2);
  c.fillStyle = "#fff";
  c.fillRect(cx - 5.5, tipY + 27.5, 11, 2.6);
  c.fillStyle = "#ffd23f";
  c.fillRect(cx + 1.5, tipY + 27.5, 3.2, 2.6);
  c.fillStyle = "#ff7a8a";
  c.beginPath();
  c.ellipse(cx, tipY + 34, 3.6, 1.6, 0, 0, Math.PI * 2);
  c.fill();
  // beauty mark + gold hoops
  c.fillStyle = OUT;
  c.beginPath();
  c.arc(cx + 8.5, tipY + 27, 1, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#ffd23f";
  c.lineWidth = 2;
  for (const ex of [cx - 14.5, cx + 14.5]) {
    c.beginPath();
    c.arc(ex, tipY + 30, 3.4, 0, Math.PI * 2);
    c.stroke();
  }
}

function ladFigure(c: CanvasRenderingContext2D, t: number, lx: number, ly: number, x: number, tipY: number, baseY: number, kind: number) {
  const cx = x + 32;
  const skin = SKINS[(kind + 1) % 3];
  const shirt = SHIRTS[kind % 4];
  const pts = ladPoints(x, tipY, baseY);

  // baggy jeans + loud striped shirt
  poly(c, pts);
  c.fillStyle = "#3b4d8a";
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = shirt;
  c.fillRect(x, tipY + 34, 64, 54);
  c.fillStyle = "rgba(255,255,255,0.55)";
  for (let yy = tipY + 40; yy < tipY + 86; yy += 10) c.fillRect(x, yy, 64, 3.4);
  c.fillStyle = "rgba(0,0,0,0.25)";
  c.fillRect(x, tipY + 86, 64, 2.6);
  c.strokeStyle = "rgba(0,0,0,0.35)";
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(cx, tipY + 90);
  c.lineTo(cx, baseY);
  for (let fy = tipY + 106; fy < baseY; fy += 22) {
    c.moveTo(x + 8, fy);
    c.lineTo(x + 22, fy + 4);
    c.moveTo(x + 42, fy + 6);
    c.lineTo(x + 56, fy + 2);
  }
  c.stroke();
  c.restore();
  poly(c, pts);
  outline(c, 3.2);

  // arms
  for (const [sx, hx] of [
    [x + 9, x + 4],
    [x + 55, x + 60],
  ]) {
    c.beginPath();
    c.moveTo(sx, tipY + 38);
    c.lineTo(hx, tipY + 72);
    c.strokeStyle = OUT;
    c.lineWidth = 13;
    c.stroke();
    c.strokeStyle = shirt;
    c.lineWidth = 8.5;
    c.stroke();
    c.beginPath();
    c.arc(hx, tipY + 76, 6, 0, Math.PI * 2);
    c.fillStyle = skin;
    c.fill();
    outline(c, 2.2);
  }

  // thick gold chain with a bling medallion
  c.beginPath();
  c.moveTo(cx - 13, tipY + 33);
  c.quadraticCurveTo(cx, tipY + 58, cx + 13, tipY + 33);
  c.strokeStyle = OUT;
  c.lineWidth = 6.5;
  c.stroke();
  c.strokeStyle = "#ffd23f";
  c.lineWidth = 3.6;
  c.stroke();
  c.beginPath();
  c.arc(cx, tipY + 55, 5.4, 0, Math.PI * 2);
  c.fillStyle = "#ffd23f";
  c.fill();
  outline(c, 2);
  c.fillStyle = "#fff";
  c.fillRect(cx - 2.5, tipY + 52, 2, 2);

  // face
  c.beginPath();
  c.arc(cx - 14, tipY + 21, 3.4, 0, Math.PI * 2);
  c.arc(cx + 14, tipY + 21, 3.4, 0, Math.PI * 2);
  c.fillStyle = skin;
  c.fill();
  outline(c, 1.8);
  c.beginPath();
  c.ellipse(cx, tipY + 19, 13, 14.5, 0, 0, Math.PI * 2);
  c.fillStyle = skin;
  c.fill();
  outline(c, 2.6);
  // stubble
  c.fillStyle = "rgba(40,20,15,0.5)";
  for (let i = 0; i < 9; i++) {
    c.beginPath();
    c.arc(cx - 8 + i * 2, tipY + 29 + (i % 3) * 1.6, 0.7, 0, Math.PI * 2);
    c.fill();
  }
  // gelled quiff
  c.beginPath();
  c.moveTo(cx - 15, tipY + 17);
  c.quadraticCurveTo(cx - 18, tipY + 2, cx - 6, tipY + 1);
  c.quadraticCurveTo(cx + 2, tipY - 3, cx + 10, tipY + 1);
  c.quadraticCurveTo(cx + 20, tipY + 4, cx + 15, tipY + 17);
  c.quadraticCurveTo(cx + 8, tipY + 8, cx - 2, tipY + 9);
  c.quadraticCurveTo(cx - 10, tipY + 9, cx - 15, tipY + 17);
  c.closePath();
  c.fillStyle = "#1c1416";
  c.fill();
  outline(c, 2.4);
  c.strokeStyle = "rgba(255,255,255,0.4)";
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(cx - 9, tipY + 4);
  c.quadraticCurveTo(cx, tipY, cx + 8, tipY + 3);
  c.stroke();
  // heavy-lidded bloodshot eyes
  for (const ex of [cx - 6, cx + 6]) {
    const ey = tipY + 19;
    c.beginPath();
    c.ellipse(ex, ey, 4.8, 4.2, 0, 0, Math.PI * 2);
    c.fillStyle = "#ffd9cf";
    c.fill();
    c.save();
    c.clip();
    c.strokeStyle = "#e0303a";
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(ex - 5, ey - 1);
    c.lineTo(ex - 2, ey + 0.5);
    c.moveTo(ex + 5, ey - 1);
    c.lineTo(ex + 2, ey + 0.8);
    c.moveTo(ex - 3, ey + 4);
    c.lineTo(ex - 1.5, ey + 2);
    c.moveTo(ex + 3, ey + 4);
    c.lineTo(ex + 1.5, ey + 2);
    c.stroke();
    c.fillStyle = "#3a1f14";
    c.beginPath();
    c.arc(ex + lx * 1.2, ey + 1.6 + ly * 0.8, 2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = skin; // heavy lid
    c.fillRect(ex - 6, ey - 5, 12, 5.6);
    c.restore();
    c.beginPath();
    c.ellipse(ex, ey, 4.8, 4.2, 0, 0, Math.PI * 2);
    outline(c, 1.8);
    c.beginPath();
    c.moveTo(ex - 5, ey + 0.6);
    c.lineTo(ex + 5, ey + 0.6);
    c.lineWidth = 2;
    c.strokeStyle = OUT;
    c.stroke();
    c.beginPath();
    c.arc(ex, ey + 5.4, 4, 0.1 * Math.PI, 0.9 * Math.PI);
    c.strokeStyle = "rgba(90,40,50,0.6)";
    c.lineWidth = 1.3;
    c.stroke();
  }
  // lazy brows
  c.beginPath();
  c.moveTo(cx - 11, tipY + 11);
  c.lineTo(cx - 2, tipY + 11.5);
  c.moveTo(cx + 2, tipY + 11.5);
  c.lineTo(cx + 11, tipY + 11);
  c.strokeStyle = OUT;
  c.lineWidth = 2.4;
  c.stroke();
  // goofy grin with a gold tooth
  c.beginPath();
  c.moveTo(cx - 8, tipY + 26);
  c.quadraticCurveTo(cx, tipY + 36, cx + 8, tipY + 26);
  c.closePath();
  c.fillStyle = "#fff";
  c.fill();
  outline(c, 2.2);
  c.fillStyle = "#ffd23f";
  c.fillRect(cx + 2, tipY + 27, 3, 3);
  c.strokeStyle = OUT;
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(cx - 1, tipY + 26.5);
  c.lineTo(cx - 1, tipY + 30.5);
  c.stroke();
  // lazy smoke curls drifting up
  for (let k = 0; k < 4; k++) {
    const ph = (t * 0.018 + k * 0.25) % 1;
    const px = cx + 9 + Math.sin(ph * 7 + k) * 6;
    const py = tipY - 2 - ph * 28;
    const r = 3 + ph * 6;
    c.beginPath();
    c.arc(px, py, r, 0, Math.PI * 2);
    c.fillStyle = `rgba(240,240,250,${(1 - ph) * 0.75})`;
    c.fill();
    c.lineWidth = 1.2;
    c.strokeStyle = `rgba(43,23,16,${(1 - ph) * 0.45})`;
    c.stroke();
  }
}

export function createShaabiTheme(): Theme {
  const rnd = mulberry(77);
  const blocks: Blk[] = [];
  let cx0 = 0;
  while (cx0 < LOOP - 24) {
    const w = Math.min(40 + Math.floor(rnd() * 26), LOOP - cx0);
    const h = 76 + Math.floor(rnd() * 100);
    const cols = Math.max(1, Math.floor((w - 8) / 10));
    const rows = Math.max(1, Math.floor((h - 18) / 16));
    const lit: number[] = [];
    for (let i = 0; i < cols * rows; i++) lit.push(Math.floor(rnd() * 5));
    blocks.push({
      x: cx0,
      w,
      h,
      col: Math.floor(rnd() * COLS.length),
      j: [rnd() * 6 - 3, rnd() * 6 - 3, rnd() * 6 - 3, rnd() * 6 - 3],
      roof: Math.floor(rnd() * 5),
      cols,
      rows,
      lit,
    });
    cx0 += w + 2;
  }
  const pigeons = Array.from({ length: 6 }, (_, i) => ({ x: 20 + i * 38 + rnd() * 10, y: 110 + (i % 3) * 22 + rnd() * 16, ph: rnd() * 6 }));

  const cloud = (c: CanvasRenderingContext2D, x: number, y: number, s: number) => {
    const cs = [
      [0, 0, 14],
      [16, -7, 18],
      [35, -1, 15],
      [18, 7, 14],
    ];
    c.lineWidth = 6;
    c.strokeStyle = OUT;
    for (const [dx, dy, r] of cs) {
      c.beginPath();
      c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = "#ffffff";
    for (const [dx, dy, r] of cs) {
      c.beginPath();
      c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "rgba(120,190,230,0.35)";
    c.beginPath();
    c.ellipse(x + 18 * s, y + 14 * s, 24 * s, 4 * s, 0, 0, Math.PI * 2);
    c.fill();
  };

  const sun = (c: CanvasRenderingContext2D, x: number, y: number, t: number) => {
    c.save();
    c.translate(x, y);
    c.save();
    c.rotate(t * 0.003);
    for (let k = 0; k < 12; k++) {
      c.save();
      c.rotate((k * Math.PI) / 6);
      c.beginPath();
      c.moveTo(-7, -37);
      c.lineTo(0, -55);
      c.lineTo(7, -37);
      c.closePath();
      c.fillStyle = "#ffb000";
      c.fill();
      outline(c, 2.4);
      c.restore();
    }
    c.restore();
    c.beginPath();
    c.arc(0, 0, 36, 0, Math.PI * 2);
    c.fillStyle = "#ffd93b";
    c.fill();
    outline(c, 3.5);
    c.fillStyle = "#16100c";
    rr(c, -24, -13, 20, 13, 6);
    c.fill();
    rr(c, 4, -13, 20, 13, 6);
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = "#16100c";
    c.beginPath();
    c.moveTo(-5, -9);
    c.lineTo(5, -9);
    c.stroke();
    c.fillStyle = "rgba(255,255,255,0.7)";
    c.fillRect(-20, -10, 5, 2);
    c.fillRect(8, -10, 5, 2);
    c.beginPath();
    c.arc(0, 6, 15, 0.15 * Math.PI, 0.85 * Math.PI);
    c.lineWidth = 3;
    c.strokeStyle = OUT;
    c.stroke();
    c.fillStyle = "#16100c";
    c.beginPath();
    c.ellipse(-7, 9, 9, 4, -0.25, 0, Math.PI * 2);
    c.ellipse(7, 9, 9, 4, 0.25, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(255,90,90,0.55)";
    c.beginPath();
    c.arc(-24, 4, 4.5, 0, Math.PI * 2);
    c.arc(24, 4, 4.5, 0, Math.PI * 2);
    c.fill();
    c.restore();
  };

  const pigeon = (c: CanvasRenderingContext2D, x: number, y: number, fl: number) => {
    c.lineJoin = "round";
    // wings
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(x - 1, y - 1);
      c.quadraticCurveTo(x - 6, y - 10 - fl * s, x - 12, y - 4 - fl * 0.6);
      c.quadraticCurveTo(x - 6, y - 2, x - 1, y - 1);
      c.fillStyle = s === 1 ? "#e9edf3" : "#b9c2d0";
      c.fill();
      outline(c, 1.6);
      if (s === -1) break;
    }
    c.beginPath();
    c.ellipse(x, y, 8, 4.4, 0, 0, Math.PI * 2);
    c.fillStyle = "#cfd6df";
    c.fill();
    outline(c, 1.8);
    c.beginPath();
    c.arc(x + 8, y - 2, 3.2, 0, Math.PI * 2);
    c.fillStyle = "#cfd6df";
    c.fill();
    outline(c, 1.6);
    c.fillStyle = "#ff9a3d";
    c.beginPath();
    c.moveTo(x + 11, y - 2.5);
    c.lineTo(x + 14, y - 1.5);
    c.lineTo(x + 11, y - 0.8);
    c.closePath();
    c.fill();
  };

  const drawFarMosques = (c: CanvasRenderingContext2D, offset: number) => {
    const off = wrap(offset, LOOP);
    const base = GROUND_Y - 40;
    const items: [string, number, number, number][] = [
      ["m", 50, 104, 0],
      ["d", 105, 24, 2],
      ["m", 160, 90, 1],
      ["m", 340, 118, 4],
      ["d", 395, 20, 3],
      ["m", 530, 104, 5],
      ["d", 560, 28, 0],
      ["m", 590, 104, 5],
      ["d", 660, 18, 1],
    ];
    c.lineJoin = "round";
    for (const [k, wx, val, ci] of items) {
      let sx = wrap(wx - off, LOOP);
      if (sx > LOOP - 60) sx -= LOOP;
      if (sx > W + 60) continue;
      const col = COLS[ci];
      if (k === "m") {
        c.fillStyle = col;
        c.beginPath();
        c.rect(sx - 5, base - val, 10, val + 20);
        c.fill();
        outline(c, 2.5);
        c.beginPath();
        c.rect(sx - 8, base - val * 0.7, 16, 5);
        c.fillStyle = "#fff6d8";
        c.fill();
        outline(c, 2.2);
        c.beginPath();
        c.moveTo(sx - 6.5, base - val);
        c.lineTo(sx, base - val - 24);
        c.lineTo(sx + 6.5, base - val);
        c.closePath();
        c.fillStyle = "#3fd0c9";
        c.fill();
        outline(c, 2.4);
        c.beginPath();
        c.arc(sx, base - val - 29, 3.4, 0.3 * Math.PI, 1.9 * Math.PI);
        c.strokeStyle = OUT;
        c.lineWidth = 2;
        c.stroke();
      } else {
        c.fillStyle = col;
        c.beginPath();
        c.rect(sx - val - 6, base - 4, (val + 6) * 2, 30);
        c.fill();
        outline(c, 2.5);
        c.beginPath();
        c.arc(sx, base - 4, val, Math.PI, 0);
        c.closePath();
        c.fillStyle = "#ffd23f";
        c.fill();
        outline(c, 2.5);
        c.beginPath();
        c.moveTo(sx, base - 4 - val);
        c.lineTo(sx, base - 4 - val - 9);
        c.stroke();
      }
    }
    c.fillStyle = "#e9b36a";
    c.fillRect(-10, base + 12, W + 20, 60);
  };

  const drawBlocks = (c: CanvasRenderingContext2D, offset: number, t: number) => {
    const off = wrap(offset, LOOP);
    for (const b of blocks) {
      let sx = wrap(b.x - off, LOOP);
      if (sx > LOOP - 70) sx -= LOOP;
      if (sx > W + 10 || sx + b.w < -10) continue;
      const top = GROUND_Y - b.h;
      const pts = [
        [sx, GROUND_Y + 4],
        [sx + b.j[0], top + b.j[1]],
        [sx + b.w + b.j[2], top + b.j[3]],
        [sx + b.w, GROUND_Y + 4],
      ];
      poly(c, pts);
      c.fillStyle = COLS[b.col];
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = "rgba(0,0,0,0.13)";
      c.fillRect(sx + b.w - 9, top - 8, 9, b.h + 14);
      c.fillStyle = "rgba(255,255,255,0.2)";
      c.fillRect(sx, top - 8, b.w, 11);
      c.restore();
      poly(c, pts);
      outline(c, 3);
      if (b.roof === 0) {
        rr(c, sx + 6, top - 12, 17, 13, 3);
        c.fillStyle = "#8a98a8";
        c.fill();
        outline(c, 2.4);
      } else if (b.roof === 1) {
        c.beginPath();
        c.ellipse(sx + b.w - 14, top - 6, 8, 5, -0.5, 0, Math.PI * 2);
        c.fillStyle = "#ffffff";
        c.fill();
        outline(c, 2.2);
      } else if (b.roof === 2) {
        // TV antenna – V shape (not cross)
        c.beginPath();
        c.moveTo(sx + b.w / 2, top);
        c.lineTo(sx + b.w / 2, top - 18);
        c.moveTo(sx + b.w / 2, top - 18);
        c.lineTo(sx + b.w / 2 - 8, top - 28);
        c.moveTo(sx + b.w / 2, top - 18);
        c.lineTo(sx + b.w / 2 + 8, top - 28);
        c.strokeStyle = OUT;
        c.lineWidth = 2.4;
        c.stroke();
      } else if (b.roof === 3) {
        c.beginPath();
        c.moveTo(sx + 3, top - 8);
        c.quadraticCurveTo(sx + b.w / 2, top + 2, sx + b.w - 3, top - 8);
        c.strokeStyle = OUT;
        c.lineWidth = 1.8;
        c.stroke();
        const cl = ["#e8453c", "#ffffff", "#2f7fd1"];
        for (let k = 0; k < 3; k++) {
          const px = sx + 9 + k * ((b.w - 20) / 2);
          c.fillStyle = cl[k];
          c.fillRect(px - 3, top - 4 + (k === 1 ? 2 : 0), 6, 8);
          c.lineWidth = 1.4;
          c.strokeStyle = OUT;
          c.strokeRect(px - 3, top - 4 + (k === 1 ? 2 : 0), 6, 8);
        }
      } else {
        // rooftop pigeon coop with the waving rag on a pole
        rr(c, sx + 5, top - 22, 26, 23, 3);
        c.fillStyle = "#b8793c";
        c.fill();
        outline(c, 2.4);
        poly(c, [
          [sx + 3, top - 22],
          [sx + 18, top - 33],
          [sx + 33, top - 22],
        ]);
        c.fillStyle = "#e8453c";
        c.fill();
        outline(c, 2.4);
        c.strokeStyle = OUT;
        c.lineWidth = 1.2;
        c.beginPath();
        for (let k = 1; k < 4; k++) {
          c.moveTo(sx + 5 + k * 6.5, top - 20);
          c.lineTo(sx + 5 + k * 6.5, top - 2);
        }
        c.stroke();
        const wv = Math.sin(t * 0.12) * 4;
        c.beginPath();
        c.moveTo(sx + b.w - 8, top);
        c.lineTo(sx + b.w - 8, top - 46);
        c.strokeStyle = OUT;
        c.lineWidth = 2.4;
        c.stroke();
        c.beginPath();
        c.moveTo(sx + b.w - 8, top - 46);
        c.quadraticCurveTo(sx + b.w - 18, top - 42 + wv, sx + b.w - 26, top - 46 + wv);
        c.quadraticCurveTo(sx + b.w - 18, top - 38 + wv, sx + b.w - 8, top - 38);
        c.fillStyle = "#ff3b3b";
        c.fill();
        outline(c, 1.6);
      }
      for (let r = 0; r < b.rows; r++) {
        for (let k = 0; k < b.cols; k++) {
          const kind = b.lit[r * b.cols + k];
          const wx = sx + 6 + k * 10;
          const wy = top + 12 + r * 16;
          c.fillStyle = kind === 0 ? "#2f9a5a" : kind < 3 ? "#fff3a0" : "#3a6a9a";
          c.fillRect(wx, wy, 6, 9);
          c.lineWidth = 1.5;
          c.strokeStyle = OUT;
          c.strokeRect(wx, wy, 6, 9);
        }
      }
    }
    const cols = ["#e8453c", "#ffd23f", "#2fa86a", "#2f7fd1", "#ffffff"];
    for (let k = 0; k < 6; k++) {
      let sx = wrap(k * 120 + 10 - off, LOOP);
      if (sx > LOOP - 130) sx -= LOOP;
      if (sx > W + 10) continue;
      const y0 = GROUND_Y - 150 - (k % 2) * 22;
      const ex = sx + 120;
      const ey = y0 + (k % 2 ? -8 : 8);
      const cy = (y0 + ey) / 2 + 26;
      c.strokeStyle = OUT;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(sx, y0);
      c.quadraticCurveTo((sx + ex) / 2, cy, ex, ey);
      c.stroke();
      for (let i = 1; i < 10; i++) {
        const u = i / 10;
        const bx = (1 - u) * (1 - u) * sx + 2 * (1 - u) * u * ((sx + ex) / 2) + u * u * ex;
        const by = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * ey;
        c.beginPath();
        c.moveTo(bx - 5, by);
        c.lineTo(bx + 5, by);
        c.lineTo(bx, by + 11);
        c.closePath();
        c.fillStyle = cols[(i + k) % cols.length];
        c.fill();
        c.lineWidth = 1.3;
        c.stroke();
      }
    }
  };

  // ── obstacles ──
  const chairsTower = (c: CanvasRenderingContext2D, p: PillarView, tipY: number, baseY: number) => {
    const x = p.x;
    const w = PILLAR_W;
    const n = Math.ceil((baseY - tipY) / 24) + 1;
    for (let k = n; k >= 0; k--) {
      const y = tipY + k * 24;
      const [main, dark] = CHAIRS[(p.id + k) % 4];
      const off = (hash(p.id * 13 + k) % 5) - 2;
      rr(c, x + 5 + off, y, w - 10, 30, 9);
      c.fillStyle = main;
      c.fill();
      outline(c, 3);
      c.fillStyle = dark;
      for (let i = 0; i < 3; i++) {
        rr(c, x + 14 + off + i * 12, y + 5, 6, 14, 3);
        c.fill();
      }
      rr(c, x + 2 + off, y + 22, w - 4, 9, 4);
      c.fillStyle = dark;
      c.fill();
      outline(c, 2.6);
      c.fillStyle = "rgba(255,255,255,0.35)";
      c.fillRect(x + 11 + off, y + 2.5, 14, 2.4);
    }
  };

  const baladi = (c: CanvasRenderingContext2D, v: View, p: PillarView, tipY: number, baseY: number, pal: (typeof PALS)[number]) => {
    const x = p.x;
    const w = PILLAR_W;
    const roof = tipY + 16;
    c.fillStyle = pal.a;
    c.fillRect(x, roof, w, baseY - roof);
    c.fillStyle = "rgba(0,0,0,0.13)";
    c.fillRect(x + w - 10, roof, 10, baseY - roof);
    c.fillStyle = pal.b;
    c.fillRect(x, roof, w, 9);
    c.fillStyle = OUT;
    c.fillRect(x, roof + 9, w, 2.6);
    rr(c, x + 0.12 * w, tipY, 0.38 * w, 17, 5);
    c.fillStyle = "#8a98a8";
    c.fill();
    outline(c, 2.6);
    c.fillStyle = "rgba(255,255,255,0.4)";
    c.fillRect(x + 0.12 * w + 4, tipY + 3, 4, 9);
    c.beginPath();
    c.ellipse(x + 0.75 * w, tipY + 12, 8, 5, -0.4, 0, Math.PI * 2);
    c.fillStyle = "#ffffff";
    c.fill();
    outline(c, 2.4);
    const ey = roof + 32;
    for (const ex of [x + 19, x + 45]) {
      c.beginPath();
      c.arc(ex, ey, 11, 0, Math.PI * 2);
      c.fillStyle = "#fff";
      c.fill();
      outline(c, 2.8);
      const dx = clamp((v.flyX - ex) / 60, -1, 1) * 5;
      const dy = clamp((v.flyY - ey) / 80, -1, 1) * 5;
      c.beginPath();
      c.arc(ex + dx, ey + dy, 5.2, 0, Math.PI * 2);
      c.fillStyle = "#16100c";
      c.fill();
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(ex + dx + 1.8, ey + dy - 1.8, 1.7, 0, Math.PI * 2);
      c.fill();
    }
    c.beginPath();
    c.moveTo(x + 9, ey - 19);
    c.lineTo(x + 27, ey - 13);
    c.moveTo(x + 37, ey - 13);
    c.lineTo(x + 55, ey - 19);
    c.strokeStyle = OUT;
    c.lineWidth = 4.2;
    c.lineCap = "round";
    c.stroke();
    const my = ey + 21;
    c.beginPath();
    c.moveTo(x + 13, my);
    c.quadraticCurveTo(x + 32, my + 20, x + 51, my);
    c.closePath();
    c.fillStyle = "#fff";
    c.fill();
    outline(c, 2.8);
    c.beginPath();
    for (let k = 1; k < 5; k++) {
      c.moveTo(x + 13 + k * 7.6, my + 1);
      c.lineTo(x + 13 + k * 7.6, my + 7 + Math.sin((k / 5) * Math.PI) * 4);
    }
    c.lineWidth = 1.6;
    c.stroke();
    let row = 0;
    for (let y0 = roof + 82; y0 + 24 < baseY - 4; y0 += 38, row++) {
      for (let col = 0; col < 2; col++) {
        const wx = x + 10 + col * 30;
        const kind = hash(p.id * 31 + row * 7 + col * 13) % 4;
        c.fillStyle = kind === 0 ? "#2f9a5a" : kind === 1 ? "#fff3a0" : "#3a6a9a";
        c.fillRect(wx, y0, 16, 22);
        c.lineWidth = 2.4;
        c.strokeStyle = OUT;
        c.strokeRect(wx, y0, 16, 22);
        c.beginPath();
        c.moveTo(wx + 8, y0);
        c.lineTo(wx + 8, y0 + 22);
        c.moveTo(wx, y0 + 11);
        c.lineTo(wx + 16, y0 + 11);
        c.lineWidth = 1.4;
        c.stroke();
      }
    }
    poly(c, buildingPoints(x, tipY, baseY));
    outline(c, 3.2);
  };

  const slipper = (c: CanvasRenderingContext2D, v: View, p: PillarView, tipY: number, pal: (typeof PALS)[number]) => {
    const x = p.x;
    const arm = topKind(p.id) === 1;
    const cx = x + PILLAR_W / 2;
    const sole = slipperPoints(x, tipY, -6, arm).slice(2, 19);
    c.save();
    c.translate(3, 5);
    smoothPoly(c, sole);
    c.fillStyle = pal.shoeD;
    c.fill();
    outline(c, 3);
    c.restore();
    smoothPoly(c, sole);
    c.fillStyle = pal.shoe;
    c.fill();
    outline(c, 3.4);
    c.save();
    c.translate(cx, tipY - 48);
    c.scale(0.7, 0.78);
    c.translate(-cx, -(tipY - 48));
    smoothPoly(c, sole);
    c.fillStyle = "rgba(255,255,255,0.28)";
    c.fill();
    c.restore();
    c.lineCap = "round";
    c.strokeStyle = OUT;
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(cx - 23, tipY - 54);
    c.lineTo(cx, tipY - 70);
    c.lineTo(cx + 23, tipY - 54);
    c.stroke();
    c.strokeStyle = "#f4efe0";
    c.lineWidth = 6;
    c.stroke();

    if (!arm) {
      c.strokeStyle = OUT;
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(cx, -8);
      c.lineTo(cx, tipY - 72);
      c.stroke();
      c.strokeStyle = "#d9a45a";
      c.lineWidth = 3.6;
      c.stroke();
      c.beginPath();
      c.arc(cx, tipY - 70, 4.5, 0, Math.PI * 2);
      c.fillStyle = "#f4efe0";
      c.fill();
      outline(c, 2.4);
    } else {
      // a fat arm out of a balcony, gripping the flip-flop
      const end = tipY - 78;
      const floral = hash(p.id) % 2 === 0;
      c.save();
      c.beginPath();
      c.rect(cx - 12, -8, 24, end + 8);
      c.clip();
      c.fillStyle = SKINS[hash(p.id * 3) % 3];
      c.fillRect(cx - 11, -8, 22, end + 8);
      const sleeveEnd = Math.min(end - 24, 34);
      c.fillStyle = floral ? "#ff4f9a" : "#2b2233";
      c.fillRect(cx - 12, -8, 24, sleeveEnd + 8);
      if (floral) {
        c.fillStyle = "#fff6b0";
        for (let fy = 2; fy < sleeveEnd; fy += 14) {
          c.beginPath();
          c.arc(cx - 4 + (fy % 28 ? 8 : 0), fy, 2.4, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.fillStyle = "rgba(0,0,0,0.14)";
      c.fillRect(cx + 4, -8, 7, end + 8);
      c.fillStyle = OUT;
      c.fillRect(cx - 12, sleeveEnd, 24, 2.6);
      // gold bangles
      for (let k = 0; k < 3; k++) {
        const by = sleeveEnd + 9 + k * 7;
        if (by < end - 12) {
          c.fillStyle = "#ffd23f";
          c.fillRect(cx - 12, by, 24, 4);
          c.fillStyle = OUT;
          c.fillRect(cx - 12, by + 4, 24, 1.4);
        }
      }
      c.restore();
      c.strokeStyle = OUT;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(cx - 11.5, -8);
      c.lineTo(cx - 11.5, end);
      c.moveTo(cx + 11.5, -8);
      c.lineTo(cx + 11.5, end);
      c.stroke();
      // fist
      c.beginPath();
      c.arc(cx, tipY - 72, 12.5, 0, Math.PI * 2);
      c.fillStyle = SKINS[hash(p.id * 3) % 3];
      c.fill();
      outline(c, 3);
      c.beginPath();
      for (let k = 0; k < 3; k++) {
        c.moveTo(cx - 8 + k * 8, tipY - 65);
        c.lineTo(cx - 8 + k * 8, tipY - 80);
      }
      c.lineWidth = 1.8;
      c.stroke();
    }

    const ey = tipY - 34;
    for (const ex of [cx - 8, cx + 8]) {
      c.beginPath();
      c.arc(ex, ey, 5.6, 0, Math.PI * 2);
      c.fillStyle = "#fff";
      c.fill();
      outline(c, 2.2);
      const dx = clamp((v.flyX - ex) / 60, -1, 1) * 2.2;
      const dy = clamp((v.flyY - ey) / 80, -1, 1) * 2.2;
      c.beginPath();
      c.arc(ex + dx, ey + dy, 2.5, 0, Math.PI * 2);
      c.fillStyle = "#16100c";
      c.fill();
    }
    c.beginPath();
    c.moveTo(cx - 15, ey - 9);
    c.lineTo(cx - 3, ey - 4);
    c.moveTo(cx + 15, ey - 9);
    c.lineTo(cx + 3, ey - 4);
    c.strokeStyle = OUT;
    c.lineWidth = 3.4;
    c.stroke();
    const my = tipY - 17;
    rr(c, cx - 11, my, 22, 8, 3);
    c.fillStyle = "#fff";
    c.fill();
    outline(c, 2.2);
    c.beginPath();
    for (let k = 1; k < 4; k++) {
      c.moveTo(cx - 11 + k * 5.5, my);
      c.lineTo(cx - 11 + k * 5.5, my + 8);
    }
    c.lineWidth = 1.4;
    c.stroke();
  };

  // ── street life ──
  const wheel = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = "#2a2430";
    c.fill();
    outline(c, 2.2);
    c.beginPath();
    c.arc(x, y, r * 0.42, 0, Math.PI * 2);
    c.fillStyle = "#d9d4c8";
    c.fill();
  };

  const taxi = (c: CanvasRenderingContext2D, x: number, yb: number) => {
    rr(c, x, yb - 18, 64, 15, 5);
    c.fillStyle = "#23202b";
    c.fill();
    outline(c, 2.6);
    poly(c, [
      [x + 10, yb - 18],
      [x + 17, yb - 31],
      [x + 47, yb - 31],
      [x + 56, yb - 18],
    ]);
    c.fillStyle = "#f5f1e6";
    c.fill();
    outline(c, 2.6);
    poly(c, [
      [x + 15, yb - 20],
      [x + 20, yb - 29],
      [x + 44, yb - 29],
      [x + 51, yb - 20],
    ]);
    c.fillStyle = "#9bd4e8";
    c.fill();
    c.fillStyle = "#f5f1e6";
    for (let k = 0; k < 8; k++) if (k % 2 === 0) c.fillRect(x + 4 + k * 7.5, yb - 12, 7.5, 4);
    rr(c, x + 26, yb - 37, 14, 6, 2);
    c.fillStyle = "#ffd23f";
    c.fill();
    outline(c, 2);
    wheel(c, x + 14, yb - 3, 7);
    wheel(c, x + 50, yb - 3, 7);
    c.fillStyle = "#fff3a0";
    c.beginPath();
    c.arc(x + 2, yb - 13, 3, 0, Math.PI * 2);
    c.fill();
    outline(c, 1.6);
  };

  const tukTuk = (c: CanvasRenderingContext2D, x: number, yb: number) => {
    poly(c, [
      [x + 2, yb - 16],
      [x + 5, yb - 30],
      [x + 26, yb - 30],
      [x + 30, yb - 16],
    ]);
    c.fillStyle = "#2a2430";
    c.fill();
    outline(c, 2.6);
    rr(c, x, yb - 18, 34, 14, 5);
    c.fillStyle = "#ffd23f";
    c.fill();
    outline(c, 2.6);
    poly(c, [
      [x + 22, yb - 18],
      [x + 25, yb - 27],
      [x + 29, yb - 18],
    ]);
    c.fillStyle = "#9bd4e8";
    c.fill();
    wheel(c, x + 7, yb - 3, 5.5);
    wheel(c, x + 14, yb - 3, 5.5);
    wheel(c, x + 31, yb - 3, 5);
    c.fillStyle = "#fff3a0";
    c.beginPath();
    c.arc(x + 34, yb - 13, 2.6, 0, Math.PI * 2);
    c.fill();
  };

  const cat = (c: CanvasRenderingContext2D, x: number, yb: number, t: number) => {
    c.beginPath();
    c.moveTo(x - 7, yb - 4);
    c.quadraticCurveTo(x - 20, yb - 6 + Math.sin(t * 0.08) * 4, x - 15, yb - 20);
    c.strokeStyle = OUT;
    c.lineWidth = 7;
    c.lineCap = "round";
    c.stroke();
    c.strokeStyle = "#ff9a3d";
    c.lineWidth = 3.6;
    c.stroke();
    c.beginPath();
    c.ellipse(x, yb - 8, 8, 9, 0, 0, Math.PI * 2);
    c.fillStyle = "#ff9a3d";
    c.fill();
    outline(c, 2.6);
    poly(c, [
      [x - 7, yb - 22],
      [x - 6, yb - 31],
      [x - 1, yb - 25],
    ]);
    c.fill();
    outline(c, 2.2);
    poly(c, [
      [x + 7, yb - 22],
      [x + 6, yb - 31],
      [x + 1, yb - 25],
    ]);
    c.fill();
    outline(c, 2.2);
    c.beginPath();
    c.arc(x, yb - 19, 8, 0, Math.PI * 2);
    c.fillStyle = "#ff9a3d";
    c.fill();
    outline(c, 2.6);
    c.fillStyle = OUT;
    c.beginPath();
    c.arc(x - 3, yb - 20, 1.4, 0, Math.PI * 2);
    c.arc(x + 3, yb - 20, 1.4, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(x - 1.2, yb - 16.5);
    c.lineTo(x + 1.2, yb - 16.5);
    c.lineTo(x, yb - 15);
    c.closePath();
    c.fillStyle = "#ff6a8a";
    c.fill();
  };

  /** Coffee-house corner: two relaxed regulars, a shisha and tea glasses. */
  const ahwa = (c: CanvasRenderingContext2D, t: number, x: number, yb: number) => {
    // plastic chairs
    for (const cxp of [x - 30, x + 40]) {
      rr(c, cxp - 8, yb - 36, 16, 22, 4);
      c.fillStyle = "#e8453c";
      c.fill();
      outline(c, 2);
    }
    // the regulars
    c.save();
    c.translate(x - 30, yb - 12);
    c.scale(0.34, 0.34);
    ladFigure(c, t, 0.4, 0, -32, -112, -26, 1);
    c.restore();
    c.save();
    c.translate(x + 40, yb - 12);
    c.scale(0.34, 0.34);
    ladFigure(c, t + 40, -0.4, 0, -32, -112, -26, 3);
    c.restore();
    // table
    rr(c, x - 12, yb - 20, 44, 5, 2);
    c.fillStyle = "#b8793c";
    c.fill();
    outline(c, 2);
    c.beginPath();
    c.moveTo(x - 6, yb - 15);
    c.lineTo(x - 8, yb);
    c.moveTo(x + 26, yb - 15);
    c.lineTo(x + 28, yb);
    c.strokeStyle = OUT;
    c.lineWidth = 2.6;
    c.stroke();
    // tea glasses
    for (const gx of [x - 4, x + 24]) {
      rr(c, gx, yb - 27, 5, 7, 1.5);
      c.fillStyle = "#b8591c";
      c.fill();
      outline(c, 1.4);
    }
    // shisha
    c.beginPath();
    c.ellipse(x + 10, yb - 28, 5.5, 7, 0, 0, Math.PI * 2);
    c.fillStyle = "#3fd0c9";
    c.fill();
    outline(c, 2);
    c.fillRect(x + 9, yb - 52, 2.4, 18);
    rr(c, x + 6, yb - 58, 8.4, 6, 2);
    c.fillStyle = "#c97a3a";
    c.fill();
    outline(c, 1.8);
    c.beginPath();
    c.moveTo(x + 5, yb - 26);
    c.quadraticCurveTo(x - 12, yb - 20, x - 22, yb - 40);
    c.strokeStyle = OUT;
    c.lineWidth = 4;
    c.stroke();
    c.strokeStyle = "#e8453c";
    c.lineWidth = 2;
    c.stroke();
    for (let k = 0; k < 4; k++) {
      const ph = (t * 0.016 + k * 0.25) % 1;
      c.beginPath();
      c.arc(x + 10 + Math.sin(ph * 6 + k) * 5, yb - 60 - ph * 30, 2.5 + ph * 5, 0, Math.PI * 2);
      c.fillStyle = `rgba(240,240,250,${(1 - ph) * 0.8})`;
      c.fill();
    }
  };

  /** A lady marching home with her shopping. */
  const walker = (c: CanvasRenderingContext2D, t: number, x: number, yb: number) => {
    const bob = Math.abs(Math.sin(t * 0.18)) * -2;
    c.save();
    c.translate(x, yb + bob);
    c.scale(0.34, 0.34);
    ladyFigure(c, t, 0.4, 0, -32, -132, 0, 3);
    // plastic bag in her hand
    c.save();
    c.translate(-14, -50);
    c.rotate(Math.sin(t * 0.18) * 0.2);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 18);
    c.strokeStyle = OUT;
    c.lineWidth = 4;
    c.stroke();
    rr(c, -14, 18, 28, 30, 8);
    c.fillStyle = "#e8453c";
    c.fill();
    outline(c, 3.4);
    c.beginPath();
    c.arc(-3, 18, 4, Math.PI, 0);
    c.moveTo(3, 24);
    c.arc(3, 24, 3, 0, Math.PI * 2);
    c.restore();
    c.restore();
  };

  return {
    id: "shaabi",
    label: "الدبانة الغتيتة",
    blurb: "ستّات بلدي وشباب مساطيل وشباشب",
    title: ["الدبانة", "الغتيتة"],
    subtitle: "طيّارة سوقي يا معلّم!",
    overTitle: "اتشبشبت يا غتيت!",
    overTitles: ["اتشبشبت يا غتيت!", "اتلحست يا بغل!", "جتك نيلة يا دبانة!", "يا عبيط ركّز!", "الدبانة راحت في داهية!", "ولا شاطر ولا حاجة!"],
    strings: {
      play: "يلّا يا معلّم",
      retry: "من تاني يا باشا",
      menu: "القايمة",
      ready: "اتجهّز يا غتيت!",
      readyHint: "دوس مسافة عشان تطيّر يا بغل",
      best: "أحسن نتيجة",
    },
    cheers: ["عاش يا معلّم!", "جامد يا باشا!", "إيه الحلاوة دي!", "فرّيت يا غتيت!", "ولا غلطة يا زميل!", "يا بوي على الدبانة!", "ماشي يا زعيم!", "يا لهوي!", "اتلمّ يا شبشب!"],
    trail: "255,255,255",
    death: ["255,230,90", "255,110,90", "255,255,255", "90,200,255"],
    additive: false,
    sound: "buzz",
    ui: {
      t0: "#fff27a",
      t1: "#ff7a2f",
      stroke: "#3b1a12",
      glow: "rgba(255,170,60,0.8)",
      p0: "#5a1f4a",
      p1: "#2e0f2e",
      border: "#ffd23f",
      band: true,
    },

    background(v: View) {
      const c = v.c;
      const g = c.createLinearGradient(0, 0, 0, GROUND_Y);
      g.addColorStop(0, "#22aedb");
      g.addColorStop(0.55, "#8fe3e6");
      g.addColorStop(1, "#ffe98a");
      c.fillStyle = g;
      c.fillRect(-20, -20, W + 40, GROUND_Y + 40);

      c.fillStyle = "rgba(255,255,255,0.17)";
      const ho = wrap(v.bg * 0.05, 14);
      c.beginPath();
      for (let y = 8, r = 0; y < 330; y += 14, r++) {
        const rad = 2.6 * (1 - y / 360);
        for (let x = -14 + (r % 2) * 7 - ho; x < W + 14; x += 14) {
          c.moveTo(x + rad, y);
          c.arc(x, y, rad, 0, Math.PI * 2);
        }
      }
      c.fill();

      const SX = 282;
      const SY = 160;
      c.save();
      c.translate(SX, SY);
      c.rotate(v.t * 0.0016);
      c.fillStyle = "rgba(255,255,255,0.15)";
      for (let k = 0; k < 7; k++) {
        const a0 = (k * 2 * Math.PI) / 7;
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, 460, a0, a0 + 0.26);
        c.closePath();
        c.fill();
      }
      c.restore();
      sun(c, SX, SY, v.t);

      const pOff = v.bg * 0.05;
      for (const [wx, hh, hw] of [
        [110, 60, 52],
        [200, 38, 34],
      ]) {
        let sx = wrap(wx - pOff, LOOP);
        if (sx > LOOP - 80) sx -= LOOP;
        if (sx > W + 80) continue;
        const base = GROUND_Y - 84;
        const pts = [
          [sx, base - hh],
          [sx - hw, base],
          [sx + hw, base],
        ];
        poly(c, pts);
        c.fillStyle = "#ffcf5a";
        c.fill();
        poly(c, [pts[0], pts[2], [sx + 3, base]]);
        c.fillStyle = "#f0a63a";
        c.fill();
        poly(c, pts);
        outline(c, 2.6);
      }

      for (const [x0, y0, s, sp] of [
        [30, 230, 1.0, 0.07],
        [190, 300, 0.8, 0.1],
        [310, 60, 0.9, 0.05],
      ]) {
        const cx = wrap(x0 - v.bg * sp - v.t * 0.04, W + 200) - 90;
        cloud(c, cx, y0 + Math.sin(v.t * 0.01 + x0) * 4, s);
      }

      // a flock of pigeons flying along
      for (const pg of pigeons) {
        const px = wrap(pg.x - v.bg * 0.1 + v.t * 0.45, W + 120) - 60;
        const py = pg.y + Math.sin(v.t * 0.02 + pg.ph) * 6;
        pigeon(c, px, py, Math.sin(v.t * 0.25 + pg.ph) * 5);
      }

      drawFarMosques(c, v.bg * 0.15);
      drawBlocks(c, v.bg * 0.34, v.t);
    },

    pillar(v: View, p: PillarView) {
      const c = v.c;
      const pal = PALS[p.pal % PALS.length];
      const bottomTip = p.gapY + p.gap / 2;
      const topTip = p.gapY - p.gap / 2;
      const base = GROUND_Y + 4;
      const k = bottomKind(p.id);
      const lx = clamp((v.flyX - (p.x + 32)) / 60, -1, 1);
      const ly = clamp((v.flyY - bottomTip) / 80, -1, 1);
      if (k === 0) ladyFigure(c, v.t + p.id * 7, lx, ly, p.x, bottomTip, base, hash(p.id * 3) % 4);
      else if (k === 1) ladFigure(c, v.t + p.id * 5, lx, ly, p.x, bottomTip, base, hash(p.id * 11) % 4);
      else if (k === 2) chairsTower(c, p, bottomTip, base);
      else baladi(c, v, p, bottomTip, base, pal);
      slipper(c, v, p, topTip, pal);
    },

    ground(v: View) {
      const c = v.c;
      const g = c.createLinearGradient(0, GROUND_Y, 0, H);
      g.addColorStop(0, "#6b5a7a");
      g.addColorStop(1, "#3d3050");
      c.fillStyle = g;
      c.fillRect(-20, GROUND_Y, W + 40, GROUND_H + 20);
      // wide pavement where the street life happens
      c.fillStyle = "#ffe9b0";
      c.fillRect(-20, GROUND_Y, W + 40, 30);
      c.strokeStyle = "rgba(120,80,40,0.35)";
      c.lineWidth = 1.5;
      const ts = v.bg % 30;
      c.beginPath();
      for (let x = -30 - ts; x < W + 30; x += 30) {
        c.moveTo(x, GROUND_Y + 14);
        c.lineTo(x - 8, GROUND_Y + 30);
      }
      c.moveTo(-20, GROUND_Y + 16);
      c.lineTo(W + 20, GROUND_Y + 16);
      c.stroke();
      c.fillStyle = OUT;
      c.fillRect(-20, GROUND_Y - 1, W + 40, 3);
      // red & white curb
      const cs = v.bg % 36;
      for (let x = -36 - cs, i = 0; x < W + 36; x += 18, i++) {
        c.fillStyle = i % 2 ? "#e8453c" : "#ffffff";
        c.fillRect(x, GROUND_Y + 30, 18, 8);
        c.fillStyle = OUT;
        c.fillRect(x, GROUND_Y + 30, 2, 8);
      }
      c.fillStyle = OUT;
      c.fillRect(-20, GROUND_Y + 29, W + 40, 2.5);
      c.fillRect(-20, GROUND_Y + 37, W + 40, 3);
      // lane dashes
      const ds = v.bg % 48;
      for (let x = -48 - ds; x < W + 48; x += 48) {
        c.fillStyle = "#ffd23f";
        c.fillRect(x, GROUND_Y + 70, 28, 6);
        c.lineWidth = 1.6;
        c.strokeStyle = OUT;
        c.strokeRect(x, GROUND_Y + 70, 28, 6);
      }
      // street life on the pavement
      ahwa(c, v.t, wrap(240 - v.bg, 1250) - 120, GROUND_Y + 28);
      walker(c, v.t, wrap(780 - v.bg * 0.85, 900) - 60, GROUND_Y + 29);
      cat(c, wrap(520 - v.bg, 1000) - 60, GROUND_Y + 27, v.t);
      taxi(c, wrap(520 - v.bg * 1.5, 780) - 110, GROUND_Y + 66);
      tukTuk(c, wrap(160 - v.bg * 0.7, 640) - 80, GROUND_Y + 85);
    },

    character(v: View, x: number, y: number, rot: number, phase: number, dead: boolean) {
      const c = v.c;
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.scale(1.12, 1.12);
      c.lineJoin = "round";
      c.lineCap = "round";
      const f = Math.sin(phase);
      const ang = 0.5 + f * 0.5;
      const wing = (a: number, alpha: number) => {
        c.save();
        c.translate(-1, -6);
        c.rotate(a);
        c.beginPath();
        c.ellipse(-13, 0, 15, 6, 0, 0, Math.PI * 2);
        c.fillStyle = `rgba(235,248,255,${alpha})`;
        c.fill();
        outline(c, 2);
        c.restore();
      };
      wing(ang + 0.15, 0.7);
      const sw = dead ? 0 : Math.sin(v.t * 0.3);
      for (let i = 0; i < 3; i++) {
        const lx = -6 + i * 5.5;
        const fx = lx + (i - 1) * 5 - 3;
        const fy = 15 + sw * (i % 2 ? -1.2 : 1.2);
        c.beginPath();
        c.moveTo(lx, 6);
        c.lineTo(lx + (i - 1) * 3 - 1.5, 11 + sw * (i % 2 ? 1 : -1));
        c.lineTo(fx, fy);
        c.strokeStyle = OUT;
        c.lineWidth = 2.2;
        c.stroke();
        c.beginPath();
        c.ellipse(fx + 1.2, fy + 1.4, 3.4, 2.2, 0, 0, Math.PI * 2);
        c.fillStyle = "#fff";
        c.fill();
        outline(c, 1.5);
      }
      c.beginPath();
      c.ellipse(-10, 3, 10, 7.5, 0.12, 0, Math.PI * 2);
      c.fillStyle = "#4b3f66";
      c.fill();
      outline(c, 2.4);
      c.strokeStyle = "#ffd23f";
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(-9, 3, 6, 2.4, 3.9);
      c.stroke();
      c.beginPath();
      c.arc(-5, 3, 6.4, 2.5, 3.8);
      c.stroke();
      c.beginPath();
      c.ellipse(0, 0, 10, 8, 0, 0, Math.PI * 2);
      c.fillStyle = "#5a4c7a";
      c.fill();
      outline(c, 2.4);
      c.beginPath();
      c.arc(11, 0.5, 8.6, 0, Math.PI * 2);
      c.fillStyle = "#4b3f66";
      c.fill();
      outline(c, 2.4);
      c.beginPath();
      c.arc(11, -1, 8.8, Math.PI * 1.02, Math.PI * 1.98);
      c.closePath();
      c.fillStyle = "#e8453c";
      c.fill();
      outline(c, 2.2);
      c.beginPath();
      c.ellipse(19.8, -2.2, 5.5, 2.2, 0.1, 0, Math.PI * 2);
      c.fillStyle = "#b82a22";
      c.fill();
      outline(c, 2);
      c.beginPath();
      c.arc(11, -9.6, 1.6, 0, Math.PI * 2);
      c.fillStyle = "#ffd23f";
      c.fill();
      c.beginPath();
      c.arc(13.6, 1, 5.8, 0, Math.PI * 2);
      c.fillStyle = "#fff";
      c.fill();
      outline(c, 2.2);
      if (dead) {
        c.strokeStyle = OUT;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(11, -1.5);
        c.lineTo(16.2, 3.5);
        c.moveTo(16.2, -1.5);
        c.lineTo(11, 3.5);
        c.stroke();
      } else {
        const look = clamp(v.vy * 0.18, -1.6, 1.6);
        c.beginPath();
        c.arc(14.9, 1.2 + look, 2.7, 0, Math.PI * 2);
        c.fillStyle = "#16100c";
        c.fill();
        c.fillStyle = "#fff";
        c.beginPath();
        c.arc(15.8, 0.3 + look, 0.9, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = "rgba(255,90,110,0.55)";
      c.beginPath();
      c.arc(8, 5.4, 2.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#1a0f0a";
      c.beginPath();
      c.ellipse(15.5, 6.6, 4.8, 2.8, -0.35, 0, Math.PI * 2);
      c.ellipse(21, 6.4, 4.8, 2.8, 0.35, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#1a0f0a";
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(25.2, 5.2, 2.1, Math.PI * 1.1, Math.PI * 2.1);
      c.stroke();
      c.beginPath();
      c.arc(11.4, 5.6, 2.1, Math.PI * 0.9, Math.PI * 1.9, true);
      c.stroke();
      if (dead) {
        // tongue out
        c.beginPath();
        c.ellipse(19, 10.5, 2.4, 3.6, 0.2, 0, Math.PI * 2);
        c.fillStyle = "#ff6a8a";
        c.fill();
        outline(c, 1.4);
      }
      wing(ang, 0.88);
      c.restore();
    },

    hit(p: PillarView) {
      const bottomTip = p.gapY + p.gap / 2;
      const base = GROUND_Y + 4;
      const k = bottomKind(p.id);
      const bottom =
        k === 0
          ? ladyPoints(p.x, bottomTip, base)
          : k === 1
            ? ladPoints(p.x, bottomTip, base)
            : k === 2
              ? chairPoints(p.x, bottomTip, base)
              : buildingPoints(p.x, bottomTip, base);
      return { bottom, top: slipperPoints(p.x, p.gapY - p.gap / 2, -6, topKind(p.id) === 1) };
    },
  };
}
