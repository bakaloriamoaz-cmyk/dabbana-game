import {
  GROUND_H,
  GROUND_Y,
  LOOP,
  PILLAR_W,
  W,
  hash,
  mulberry,
  poly,
  rr,
  wrap,
  type PillarView,
  type Theme,
  type View,
} from "../common";

// ─── "El-Hara El-Sha3biya": Egyptian popular-street caricature ───
// Visual style: heavy black outlines, warm earthy tones, crumbling plaster & brick,
// colourful posters, characters hanging out of windows.
// Every character and graphic element is an original design.

const OUT = "#1a0a06";
const PLASTER = ["#e8d9b4", "#dfc89a", "#cdb885", "#d4c090"];
// Obstacle wall paint, one row per palette (changes every 10 points like the other themes).
const WALLS = [
  PLASTER,
  ["#e3b8a0", "#d9a78c", "#cf9a80", "#dcae92"],
  ["#b4cdd0", "#a3c0c6", "#94b3ba", "#abc7ca"],
  ["#bccb98", "#adbf88", "#9fb27a", "#b5c590"],
];
const REBAR = 10; // the bare rods at the tip of an obstacle; they count as solid
const BRICK = ["#b34040", "#a03030", "#c05050"];
const POSTER_COLS = ["#fff8e0", "#e8f4ff", "#fff0e0"];
const POSTER_LINES: string[][] = [
  ["للبيع", "شقة", "ممتازة"],
  ["دروس", "خصوصية"],
  ["عيش", "حرية", "عدالة"],
  ["يا مصر", "بكرا أحلى ♥"],
  ["محل", "الحج", "أحمد"],
  ["كشري", "أبو عيسى"],
];
const GRAFFITI = ["يا رب", "الشارع\nبيجمعنا ♥", "حلوة\nيا بلدي", "دروس\nخصوصية"];

/** Concrete block with bare rebar at its end. tipY is the end of the rods, baseY the buried end. */
function pillarPoints(x: number, tipY: number, baseY: number): number[][] {
  const w = PILLAR_W;
  const wall = tipY + (baseY > tipY ? REBAR : -REBAR);
  return [
    [x, baseY],
    [x, wall],
    [x + 8, wall],
    [x + 8, tipY],
    [x + w - 8, tipY],
    [x + w - 8, wall],
    [x + w, wall],
    [x + w, baseY],
  ];
}

export function createStreetTheme(): Theme {
  const rnd = mulberry(31);

  // Static building skins for the BG
  const bg_builds: { x: number; w: number; h: number; pc: number; plas: number }[] = [];
  let bx0 = 0;
  while (bx0 < LOOP) {
    const bw = 44 + Math.floor(rnd() * 36);
    bg_builds.push({ x: bx0, w: bw, h: 90 + Math.floor(rnd() * 180), pc: Math.floor(rnd() * PLASTER.length), plas: Math.floor(rnd() * 3) });
    bx0 += bw + 2;
  }

  // Characters on balconies (pre-generated data)
  const balData: { x: number; floor: number; kind: number }[] = [];
  for (let i = 0; i < 12; i++) balData.push({ x: Math.floor(rnd() * LOOP), floor: Math.floor(rnd() * 3), kind: Math.floor(rnd() * 3) });

  // ── small helpers ──
  const fillStroke = (c: CanvasRenderingContext2D, fill: string, lw = 2.8) => {
    c.fillStyle = fill; c.fill();
    c.strokeStyle = OUT; c.lineWidth = lw; c.lineJoin = "round"; c.stroke();
  };

  const drawPoster = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, lines: string[], bgc: string, textc = "#2a1a08") => {
    rr(c, x, y, w, h, 3);
    c.fillStyle = bgc; c.fill();
    c.strokeStyle = "rgba(80,40,10,0.4)"; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = textc;
    const size = Math.min(h / (lines.length + 0.8), 14);
    c.font = `800 ${size}px sans-serif`;
    c.textAlign = "center";
    lines.forEach((l, i) => c.fillText(l, x + w / 2, y + size * 1.1 + i * (size + 2)));
    // Torn edges
    c.fillStyle = "rgba(255,255,255,0.4)";
    c.fillRect(x, y, w, 3);
  };

  const drawGraffiti = (c: CanvasRenderingContext2D, x: number, y: number, text: string, col: string) => {
    c.save();
    c.font = `800 13px sans-serif`;
    c.textAlign = "left";
    c.fillStyle = col;
    c.shadowColor = col; c.shadowBlur = 4;
    text.split("\n").forEach((l, i) => c.fillText(l, x, y + i * 15));
    c.restore();
  };

  // ── Balcony characters (original designs) ──
  const drawShoutLady = (c: CanvasRenderingContext2D, x: number, y: number, t: number, kind: number) => {
    // different robe colours per kind
    const robeCol = kind === 0 ? "#cc2244" : kind === 1 ? "#2244cc" : "#229944";
    const scarfCol = kind === 0 ? "#ffd060" : kind === 1 ? "#ff9a3d" : "#ff7aa8";
    const skin = "#e8a870";
    // robe
    c.beginPath(); c.ellipse(x, y + 22, 18, 24, 0, 0, Math.PI * 2);
    fillStroke(c, robeCol, 2);
    // scarf
    c.beginPath(); c.arc(x, y + 2, 14, Math.PI, 0);
    fillStroke(c, scarfCol, 2);
    // face
    c.beginPath(); c.arc(x, y, 12, 0, Math.PI * 2);
    fillStroke(c, skin, 2);
    // furious mouth open
    c.beginPath(); c.ellipse(x, y + 5, 5, 3.5 + Math.sin(t * 0.3) * 1.5, 0, 0, Math.PI * 2);
    fillStroke(c, "#7a1020", 1.4);
    // teeth
    c.fillStyle = "#fff"; c.fillRect(x - 3.5, y + 3, 7, 2);
    // eyes (angry brows)
    c.strokeStyle = OUT; c.lineWidth = 2.4; c.lineCap = "round";
    c.beginPath(); c.moveTo(x - 10, y - 5); c.lineTo(x - 2, y - 2); c.stroke();
    c.beginPath(); c.moveTo(x + 10, y - 5); c.lineTo(x + 2, y - 2); c.stroke();
    for (const ex of [x - 6, x + 6]) {
      c.beginPath(); c.arc(ex, y - 1, 3, 0, Math.PI * 2); fillStroke(c, "#fff", 1.4);
      c.fillStyle = OUT; c.beginPath(); c.arc(ex, y - 1, 1.3, 0, Math.PI * 2); c.fill();
    }
    // waving arm
    const aw = Math.sin(t * 0.25) * 12;
    c.strokeStyle = OUT; c.lineWidth = 7; c.lineCap = "round";
    c.beginPath(); c.moveTo(x + 14, y + 8); c.lineTo(x + 28 + aw, y - 4 + aw * 0.3); c.stroke();
    c.strokeStyle = robeCol; c.lineWidth = 5; c.stroke();
    c.beginPath(); c.arc(x + 28 + aw, y - 4 + aw * 0.3, 5, 0, Math.PI * 2);
    fillStroke(c, skin, 1.8);
    // gold hoops
    c.strokeStyle = "#ffd060"; c.lineWidth = 2;
    for (const ex of [x - 13, x + 13]) {
      c.beginPath(); c.arc(ex, y + 8, 3, 0, Math.PI * 2); c.stroke();
    }
  };

  const drawShishaMan = (c: CanvasRenderingContext2D, x: number, y: number, t: number) => {
    const skin = "#d4955a";
    // white galabiya
    c.beginPath(); c.ellipse(x, y + 22, 20, 22, 0, 0, Math.PI * 2);
    fillStroke(c, "#f0ece0", 2.5);
    // face
    c.beginPath(); c.arc(x, y, 13, 0, Math.PI * 2);
    fillStroke(c, skin, 2.5);
    // fez hat
    rr(c, x - 10, y - 20, 20, 12, 2);
    fillStroke(c, "#c03030", 2);
    c.fillStyle = "#d04040"; c.fillRect(x - 10, y - 20, 20, 4);
    c.fillStyle = "#1a0808";
    c.beginPath(); c.moveTo(x, y - 21); c.lineTo(x, y - 27); c.strokeStyle = "#1a0808"; c.lineWidth = 1.5; c.stroke();
    // thick moustache
    c.fillStyle = "#2a1208";
    c.beginPath(); c.ellipse(x - 5, y + 4, 7, 3.5, -0.3, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(x + 5, y + 4, 7, 3.5, 0.3, 0, Math.PI * 2); c.fill();
    // sleepy eyes
    c.strokeStyle = OUT; c.lineWidth = 2; c.lineCap = "round";
    for (const ex of [x - 5, x + 5]) {
      c.beginPath(); c.arc(ex, y - 2, 3.5, 0, Math.PI * 2);
      fillStroke(c, "#fce8c8", 1.5);
      c.beginPath(); c.arc(ex, y - 2, 1.5, 0, Math.PI * 2);
      fillStroke(c, "#1a0a06", 0.8);
      // sleepy lid
      c.fillStyle = skin;
      c.fillRect(ex - 4, y - 5.5, 8, 4.5);
    }
    // shisha hose drifting
    c.strokeStyle = "#3fd0c9"; c.lineWidth = 3.5; c.lineCap = "round";
    c.beginPath();
    c.moveTo(x + 10, y + 8);
    c.quadraticCurveTo(x + 22, y + 12, x + 26, y + 24);
    c.stroke();
    c.strokeStyle = "rgba(240,240,255,0.7)"; c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x + 26, y + 24);
    c.quadraticCurveTo(x + 32, y + 20, x + 30, y + 14);
    c.stroke();
    // smoke puffs
    for (let k = 0; k < 5; k++) {
      const ph = (t * 0.015 + k * 0.22) % 1;
      const px = x + 30 + Math.sin(ph * 8 + k) * 7;
      const py = y + 14 - ph * 36;
      c.beginPath(); c.arc(px, py, 3.5 + ph * 7, 0, Math.PI * 2);
      c.fillStyle = `rgba(240,240,250,${(1 - ph) * 0.7})`; c.fill();
    }
  };

  const drawKidHead = (c: CanvasRenderingContext2D, x: number, y: number, t: number) => {
    // small kid peeking from a window
    const skin = "#f0b890";
    c.beginPath(); c.arc(x, y, 10, 0, Math.PI * 2);
    fillStroke(c, skin, 2);
    // big eyes
    for (const ex of [x - 4, x + 4]) {
      c.beginPath(); c.arc(ex, y - 1, 4, 0, Math.PI * 2);
      fillStroke(c, "#fff", 1.5);
      c.fillStyle = "#1a2060"; c.beginPath(); c.arc(ex + Math.sin(t * 0.07) * 1.2, y - 1, 1.8, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = "#f07080"; c.beginPath(); c.arc(x, y + 4, 1.5, 0, Math.PI * 2); c.fill();
    // hair
    c.fillStyle = "#1a0808";
    c.beginPath(); c.arc(x, y - 8, 10, Math.PI, 0); c.fill();
  };

  // ── Building backgrounds ──
  const drawBgBuilding = (c: CanvasRenderingContext2D, bld: { x: number; w: number; h: number; pc: number; plas: number }, ox: number, t: number, _v: View) => {
    let sx = wrap(bld.x - ox, LOOP);
    if (sx > LOOP - 50) sx -= LOOP;
    if (sx + bld.w < -10 || sx > W + 10) return;
    const top = GROUND_Y - bld.h;
    // Plaster wall
    c.fillStyle = PLASTER[bld.pc];
    c.fillRect(sx, top, bld.w, bld.h);
    // Crack patches
    c.fillStyle = "rgba(0,0,0,0.08)";
    for (let cy = top + 10; cy < GROUND_Y - 10; cy += 28 + (bld.pc * 7)) {
      c.beginPath(); c.arc(sx + 8 + (cy % 20), cy, 5 + (cy % 7), 0, Math.PI * 2); c.fill();
    }
    // TV antenna on roof (V shape, not cross)
    c.strokeStyle = "#555"; c.lineWidth = 1.5; c.lineCap = "round";
    c.beginPath();
    c.moveTo(sx + bld.w * 0.5, top);
    c.lineTo(sx + bld.w * 0.5, top - 12);
    c.moveTo(sx + bld.w * 0.5, top - 12);
    c.lineTo(sx + bld.w * 0.5 - 8, top - 20);
    c.moveTo(sx + bld.w * 0.5, top - 12);
    c.lineTo(sx + bld.w * 0.5 + 8, top - 20);
    c.stroke();
    // Water tank
    rr(c, sx + 4, top - 16, bld.w * 0.42, 16, 3);
    c.fillStyle = "#7a8898"; c.fill();
    c.strokeStyle = "#556"; c.lineWidth = 1.4; c.stroke();
    // Windows with shutters
    for (let wr = 0; wr < 4; wr++) {
      for (let wc = 0; wc < Math.floor(bld.w / 16); wc++) {
        const wx = sx + 5 + wc * 16;
        const wy = top + 10 + wr * 24;
        if (wy + 12 > GROUND_Y - 4) continue;
        const lit = hash(bld.pc * 100 + wr * 10 + wc) % 3;
        c.fillStyle = lit === 0 ? "#fff0a0" : lit === 1 ? "#2a4080" : "#3a3a3a";
        c.fillRect(wx, wy, 10, 14);
        c.strokeStyle = "rgba(0,0,0,0.5)"; c.lineWidth = 1; c.strokeRect(wx, wy, 10, 14);
        c.strokeStyle = "rgba(255,255,255,0.4)"; c.lineWidth = 0.8;
        c.beginPath(); c.moveTo(wx + 5, wy); c.lineTo(wx + 5, wy + 14); c.stroke();
        c.beginPath(); c.moveTo(wx, wy + 7); c.lineTo(wx + 10, wy + 7); c.stroke();
      }
    }
    // Balcony slab
    for (let fl = 0; fl < 3; fl++) {
      const by = top + 30 + fl * 55;
      if (by > GROUND_Y - 10) continue;
      c.fillStyle = "#b89060"; c.fillRect(sx - 6, by, bld.w + 12, 7);
      c.strokeStyle = "rgba(0,0,0,0.4)"; c.lineWidth = 1; c.strokeRect(sx - 6, by, bld.w + 12, 7);
      // railing
      c.strokeStyle = "#9a7050"; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(sx - 6, by - 14); c.lineTo(sx + bld.w + 6, by - 14); c.stroke();
      for (let ri = 0; ri < 5; ri++) {
        c.beginPath();
        c.moveTo(sx + 2 + ri * (bld.w / 5), by - 14);
        c.lineTo(sx + 2 + ri * (bld.w / 5), by);
        c.stroke();
      }
      // Balcony character (every 3rd balcony has someone)
      for (const bd of balData) {
        if (bd.floor !== fl) continue;
        const bx2 = wrap(bd.x - ox, LOOP);
        if (Math.abs(bx2 - (sx + bld.w / 2)) > bld.w / 2 + 20) continue;
        if (bd.kind === 0) drawShoutLady(c, sx + bld.w / 2, by - 36, t, bd.kind % 3);
        else if (bd.kind === 1) drawShishaMan(c, sx + bld.w / 2, by - 36, t);
        else drawKidHead(c, sx + bld.w / 2, by - 20, t);
      }
    }
    // Laundry lines
    c.strokeStyle = "#7a6050"; c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(sx, top + bld.h * 0.4); c.lineTo(sx + bld.w, top + bld.h * 0.4 + 4); c.stroke();
    const clothCols = ["#e8453c", "#fff", "#2f7fd1", "#ffd23f", "#ff7aa8"];
    for (let ci = 0; ci < 4; ci++) {
      const cx2 = sx + 4 + ci * (bld.w / 4);
      const cy2 = top + bld.h * 0.4 + ci * 0.8;
      c.fillStyle = clothCols[(ci + bld.pc) % clothCols.length];
      c.fillRect(cx2, cy2, 7, 10 + (ci % 3) * 4);
      c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = 0.8; c.strokeRect(cx2, cy2, 7, 10 + (ci % 3) * 4);
    }
    // Poster (every other building)
    if (bld.pc % 2 === 0) {
      const pdata = POSTER_LINES[(bld.pc * 3 + bld.plas) % POSTER_LINES.length];
      drawPoster(c, sx + 4, top + bld.h * 0.6, bld.w - 8, 42, pdata, POSTER_COLS[bld.plas % 3]);
    }
    // Graffiti on walls
    if (bld.plas === 2) drawGraffiti(c, sx + 4, top + bld.h * 0.5, GRAFFITI[bld.pc % GRAFFITI.length], "#c03030");
    // Dark side of building
    c.fillStyle = "rgba(0,0,0,0.14)";
    c.fillRect(sx + bld.w - 7, top, 7, bld.h);
    // Outline
    c.strokeStyle = OUT; c.lineWidth = 2.5; c.lineJoin = "round";
    c.strokeRect(sx, top, bld.w, bld.h);
  };

  // ── Obstacle pillars ──
  const drawPillar = (c: CanvasRenderingContext2D, px: number, tipY: number, baseY: number, pid: number, pal: number) => {
    const isBottom = baseY > tipY; // standing on the ground (otherwise it hangs from the top)
    const wallTip = tipY + (isBottom ? REBAR : -REBAR);
    const minY = Math.min(wallTip, baseY);
    const height = Math.abs(baseY - wallTip);
    const pc = pid % PLASTER.length;

    // Rebar sticking out into the gap, exactly up to tipY
    c.strokeStyle = "#6a7a7a"; c.lineWidth = 2; c.lineCap = "butt";
    c.beginPath();
    [px + 10, px + PILLAR_W / 2, px + PILLAR_W - 10].forEach((rx, i) => {
      const len = REBAR - ((pid + i) % 3) * 1.5;
      c.moveTo(rx, wallTip); c.lineTo(rx, wallTip + (isBottom ? -len : len));
    });
    c.stroke();

    // Shadow
    c.fillStyle = "rgba(0,0,0,0.22)";
    c.fillRect(px + 5, minY, PILLAR_W, height);
    // Main plaster body
    c.fillStyle = WALLS[pal % WALLS.length][pc];
    c.fillRect(px, minY, PILLAR_W, height);
    // Crumbled brick zone at the gap edge (rows are offset like real brickwork, cut at the wall sides)
    const brickY = isBottom ? minY : minY + height - 28;
    for (let row = 0; row < 5; row++) {
      for (let col = -1; col < 4; col++) {
        const bh = 5.5;
        const left = px + 2 + col * 16 + (row % 2 ? 0 : 8);
        const bx = Math.max(px + 2, left);
        const bw = Math.min(px + PILLAR_W - 2, left + 15) - bx;
        if (bw <= 0) continue;
        const by2 = brickY + row * bh;
        c.fillStyle = BRICK[(row + col + 1 + pc) % BRICK.length];
        c.fillRect(bx, by2, bw, bh);
        c.strokeStyle = "rgba(0,0,0,0.25)"; c.lineWidth = 0.6; c.strokeRect(bx, by2, bw, bh);
      }
    }
    // Crack running down the middle (seeded by the obstacle id so it keeps its shape every frame)
    const crack = mulberry(pid);
    c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = 1.2; c.lineCap = "round";
    c.beginPath();
    let cx2 = px + PILLAR_W / 2, cy2 = minY + 5;
    while (cy2 < minY + height - 5) {
      cx2 += (Math.sin(cy2 * 0.4) * 3);
      c.moveTo(cx2, cy2); cy2 += 10; cx2 += (crack() - 0.5) * 4;
      c.lineTo(cx2, cy2);
    }
    c.stroke();
    // Posters / graffiti on the pillar body
    const mid = minY + height / 2;
    if (height > 90) {
      const pdata = POSTER_LINES[(pid * 2) % POSTER_LINES.length];
      drawPoster(c, px + 6, mid - 28, PILLAR_W - 12, 56, pdata, POSTER_COLS[(pid + 1) % 3]);
    }
    if (height > 160) drawGraffiti(c, px + 7, mid + 36, GRAFFITI[pid % GRAFFITI.length], "#c03030");
    // Outline
    c.strokeStyle = OUT; c.lineWidth = 3.5; c.lineJoin = "round";
    c.strokeRect(px, minY, PILLAR_W, height);
    // Dark shading on right side
    c.fillStyle = "rgba(0,0,0,0.14)";
    c.fillRect(px + PILLAR_W - 8, minY, 8, height);
    c.fillStyle = "rgba(255,255,255,0.14)";
    c.fillRect(px, minY, 8, height);
  };

  // ── Street-level characters ──
  const drawTeaMan = (c: CanvasRenderingContext2D, x: number, y: number, t: number) => {
    // guy in galabiya with tea glass
    const skin = "#d4955a";
    c.beginPath(); c.ellipse(x, y + 15, 15, 20, 0, 0, Math.PI * 2);
    fillStroke(c, "#f0ece0", 3);
    c.beginPath(); c.arc(x, y - 2, 11, 0, Math.PI * 2);
    fillStroke(c, skin, 2.5);
    // skull cap
    c.beginPath(); c.arc(x, y - 10, 11, Math.PI, 0);
    fillStroke(c, "#f0f0f0", 2);
    // moustache
    c.fillStyle = "#2a1208";
    c.beginPath(); c.ellipse(x - 4, y + 2, 5, 2.5, -0.2, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(x + 4, y + 2, 5, 2.5, 0.2, 0, Math.PI * 2); c.fill();
    // sleepy eyes
    c.strokeStyle = OUT; c.lineWidth = 2;
    for (const ex of [x - 4, x + 4]) {
      c.beginPath(); c.moveTo(ex - 3, y - 3); c.lineTo(ex + 3, y - 3); c.stroke();
    }
    // tea glass in hand
    const tap = Math.sin(t * 0.1) * 3;
    c.save(); c.translate(x + 16, y + 5 + tap);
    rr(c, -4, 0, 8, 12, 2);
    c.fillStyle = "#b8591c"; c.fill();
    c.strokeStyle = "#7a3010"; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = "rgba(255,255,255,0.4)"; c.fillRect(-2, 1, 2, 10);
    c.restore();
    // speech bubble: "يا رب"
    if (Math.floor(t / 90) % 2 === 0) {
      rr(c, x - 32, y - 44, 54, 20, 8);
      c.fillStyle = "#fff"; c.fill();
      c.strokeStyle = OUT; c.lineWidth = 2; c.stroke();
      c.beginPath(); c.moveTo(x + 8, y - 24); c.lineTo(x + 14, y - 14); c.lineTo(x + 2, y - 24); c.closePath();
      c.fillStyle = "#fff"; c.fill(); c.stroke();
      c.fillStyle = OUT; c.font = `bold 11px sans-serif`; c.textAlign = "center";
      c.fillText("يا رب", x + 8, y - 32);
    }
  };

  const drawDog = (c: CanvasRenderingContext2D, x: number, y: number, t: number) => {
    const sc = 0.9;
    c.save(); c.translate(x, y); c.scale(sc, sc);
    const skin = "#c8a060";
    // tail wagging
    const tw = Math.sin(t * 0.3) * 20;
    c.strokeStyle = OUT; c.lineWidth = 5; c.lineCap = "round";
    c.beginPath(); c.moveTo(-18, -8); c.quadraticCurveTo(-30, -20 - tw * 0.3, -24, -32); c.stroke();
    c.strokeStyle = skin; c.lineWidth = 3.5; c.stroke();
    // body
    c.beginPath(); c.ellipse(0, 0, 20, 12, 0, 0, Math.PI * 2);
    fillStroke(c, skin, 2.5);
    // head
    c.beginPath(); c.arc(20, -6, 12, 0, Math.PI * 2);
    fillStroke(c, skin, 2.5);
    // floppy ear
    c.beginPath(); c.ellipse(18, 4, 7, 10, 0.3, 0, Math.PI * 2);
    fillStroke(c, "#a07840", 2);
    // snout
    c.beginPath(); c.ellipse(29, -4, 7, 5, 0, 0, Math.PI * 2);
    fillStroke(c, "#d4a870", 1.8);
    c.fillStyle = "#2a1208"; c.beginPath(); c.arc(31, -6, 2, 0, Math.PI * 2); c.fill();
    // tongue
    c.beginPath(); c.ellipse(32, -1, 3.5, 4, 0.2, 0, Math.PI * 2);
    fillStroke(c, "#ff7090", 1.5);
    // big eyes
    c.beginPath(); c.arc(23, -10, 4.5, 0, Math.PI * 2);
    fillStroke(c, "#fff", 1.8);
    c.fillStyle = "#1a0a06"; c.beginPath(); c.arc(23, -10, 2, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#fff"; c.beginPath(); c.arc(24, -11, 0.7, 0, Math.PI * 2); c.fill();
    // legs
    for (const lx of [-10, 2, 10]) {
      const lw = Math.sin(t * 0.2 + lx) * 3;
      c.strokeStyle = OUT; c.lineWidth = 7; c.lineCap = "round";
      c.beginPath(); c.moveTo(lx, 10); c.lineTo(lx + lw, 22); c.stroke();
      c.strokeStyle = skin; c.lineWidth = 5; c.stroke();
    }
    c.restore();
  };

  const drawCat = (c: CanvasRenderingContext2D, x: number, y: number, t: number) => {
    // grumpy alley cat
    const skin = "#4a4a52";
    c.strokeStyle = OUT; c.lineWidth = 5; c.lineCap = "round";
    c.beginPath(); c.moveTo(x - 10, y - 6); c.quadraticCurveTo(x - 24, y - 8 + Math.sin(t * 0.07) * 5, x - 20, y - 24); c.stroke();
    c.strokeStyle = skin; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.ellipse(x, y, 11, 8, 0, 0, Math.PI * 2);
    fillStroke(c, skin, 2.5);
    poly(c, [[x - 8, y - 14], [x - 6, y - 22], [x - 1, y - 15]]);
    fillStroke(c, skin, 2);
    poly(c, [[x + 2, y - 14], [x + 6, y - 22], [x + 8, y - 15]]);
    fillStroke(c, skin, 2);
    c.beginPath(); c.arc(x, y - 12, 10, 0, Math.PI * 2);
    fillStroke(c, skin, 2.5);
    c.fillStyle = "#ffccaa";
    c.beginPath(); c.arc(x - 1, y - 11, 3.5, 0, Math.PI * 2); c.fill();
    // grumpy eyes
    for (const ex of [x - 5, x + 5]) {
      c.beginPath(); c.arc(ex, y - 13, 3, 0, Math.PI * 2);
      fillStroke(c, "#ffd060", 1.5);
      c.fillStyle = "#000"; c.beginPath(); c.arc(ex, y - 13, 1.3, 0, Math.PI * 2); c.fill();
    }
    c.strokeStyle = OUT; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(x - 10, y - 17); c.lineTo(x - 3, y - 13); c.stroke();
    c.beginPath(); c.moveTo(x + 10, y - 17); c.lineTo(x + 3, y - 13); c.stroke();
    // whiskers
    c.strokeStyle = "#fff"; c.lineWidth = 0.9;
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        c.beginPath(); c.moveTo(x + side * 1, y - 10 + k * 2.5); c.lineTo(x + side * 14, y - 11 + k * 2.5); c.stroke();
      }
    }
  };

  const drawChicken = (c: CanvasRenderingContext2D, x: number, y: number, t: number) => {
    const run = Math.sin(t * 0.4) * 5;
    // body
    c.beginPath(); c.ellipse(x, y - 4, 11, 9, 0.1, 0, Math.PI * 2);
    fillStroke(c, "#c8582a", 2.5);
    // wing
    c.beginPath(); c.ellipse(x - 4, y - 4, 7, 5, -0.3, 0, Math.PI * 2);
    fillStroke(c, "#a04020", 2);
    // head
    c.beginPath(); c.arc(x + 11, y - 10, 7, 0, Math.PI * 2);
    fillStroke(c, "#c8582a", 2.5);
    // comb
    c.fillStyle = "#cc2020";
    for (let k = 0; k < 3; k++) {
      c.beginPath(); c.arc(x + 8 + k * 2.5, y - 17, 2.5, 0, Math.PI * 2); c.fill();
    }
    // beak
    poly(c, [[x + 17, y - 10], [x + 23, y - 8], [x + 17, y - 6]]);
    fillStroke(c, "#ffd060", 1.5);
    // eye
    c.beginPath(); c.arc(x + 13, y - 12, 2.5, 0, Math.PI * 2);
    fillStroke(c, "#fff", 1.4);
    c.fillStyle = "#000"; c.beginPath(); c.arc(x + 13, y - 12, 1.1, 0, Math.PI * 2); c.fill();
    // legs
    for (const lx of [x - 4, x + 4]) {
      c.strokeStyle = OUT; c.lineWidth = 5; c.lineCap = "round";
      c.beginPath(); c.moveTo(lx, y + 4); c.lineTo(lx + run, y + 14); c.stroke();
      c.strokeStyle = "#ffd060"; c.lineWidth = 3.5; c.stroke();
      c.beginPath(); c.moveTo(lx + run - 3, y + 14); c.lineTo(lx + run - 8, y + 16); c.stroke();
      c.beginPath(); c.moveTo(lx + run + 3, y + 14); c.lineTo(lx + run + 7, y + 16); c.stroke();
    }
  };

  const drawTukTuk = (c: CanvasRenderingContext2D, x: number, yb: number) => {
    // yellow/black tuk tuk heading left
    c.fillStyle = "rgba(0,0,0,0.25)";
    c.beginPath(); c.ellipse(x + 20, yb + 1, 22, 3.5, 0, 0, Math.PI * 2); c.fill();
    // body
    poly(c, [[x + 2, yb - 16], [x + 5, yb - 29], [x + 25, yb - 29], [x + 29, yb - 16]]);
    c.fillStyle = "#1f2128"; c.fill();
    rr(c, x, yb - 18, 34, 14, 5);
    c.fillStyle = "#ffd23f"; c.fill();
    c.strokeStyle = OUT; c.lineWidth = 2.5; c.lineJoin = "round"; c.stroke();
    // window
    poly(c, [[x + 22, yb - 18], [x + 25, yb - 26], [x + 29, yb - 18]]);
    c.fillStyle = "#9bd4e8"; c.fill();
    // stripe
    c.fillStyle = "#1f2128"; c.fillRect(x + 1, yb - 11, 32, 2.5);
    // wheels
    for (const wx of [x + 7, x + 14, x + 31]) {
      c.beginPath(); c.arc(wx, yb - 2, 5.5, 0, Math.PI * 2);
      fillStroke(c, "#2a2430", 2);
      c.beginPath(); c.arc(wx, yb - 2, 2.5, 0, Math.PI * 2);
      fillStroke(c, "#d9d4c8", 1.2);
    }
    // headlight
    c.beginPath(); c.arc(x + 34, yb - 13, 2.5, 0, Math.PI * 2);
    fillStroke(c, "#fff3a0", 1.5);
  };

  const drawGarbage = (c: CanvasRenderingContext2D, x: number, y: number, _hue: number) => {
    // garbage can
    rr(c, x - 12, y - 24, 24, 24, 3);
    c.fillStyle = "#2a4a2a"; c.fill();
    c.strokeStyle = OUT; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = "#1a3a1a"; c.fillRect(x - 12, y - 10, 24, 10);
    rr(c, x - 14, y - 26, 28, 5, 2);
    c.fillStyle = "#3a5a3a"; c.fill(); c.stroke();
    // spilling trash
    for (let k = 0; k < 6; k++) {
      const tx = x - 18 + k * 7;
      const ty = y - 2 - k % 3 * 5;
      c.beginPath(); c.arc(tx, ty, 3.5, 0, Math.PI * 2);
      c.fillStyle = ["#e8c060", "#c03a3a", "#4a7a4a", "#d0a060"][k % 4]; c.fill();
      c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = 1; c.stroke();
    }
    // banana peel
    c.strokeStyle = "#e8d040"; c.lineWidth = 4; c.lineCap = "round";
    c.beginPath(); c.moveTo(x - 22, y - 2); c.quadraticCurveTo(x - 14, y + 6, x - 8, y - 4); c.stroke();
    // bottle
    rr(c, x + 14, y - 14, 6, 14, 2);
    c.fillStyle = "#4a9abe"; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.5; c.stroke();
  };

  // ── Background shops ──
  const drawShops = (c: CanvasRenderingContext2D, offset: number) => {
    const shopData = [
      { x: 80, name: "كشري\nأبو عيسى", col: "#e8453c" },
      { x: 260, name: "محل\nالحاج أحمد", col: "#2f7fd1" },
      { x: 440, name: "صيدلية", col: "#2a9a4a" },
      { x: 580, name: "مطعم\nأم محمد", col: "#e88820" },
    ];
    shopData.forEach(sh => {
      let sx = wrap(sh.x - offset, LOOP);
      if (sx > LOOP - 70) sx -= LOOP;
      if (sx > W + 10) return;
      rr(c, sx, GROUND_Y - 70, 70, 70, 3);
      c.fillStyle = sh.col; c.fill();
      c.strokeStyle = OUT; c.lineWidth = 2.5; c.stroke();
      // sign
      rr(c, sx + 2, GROUND_Y - 68, 66, 28, 3);
      c.fillStyle = "#fff8e0"; c.fill();
      c.strokeStyle = OUT; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = "#2a1208"; c.font = `800 12px sans-serif`; c.textAlign = "center";
      sh.name.split("\n").forEach((l, i) => c.fillText(l, sx + 35, GROUND_Y - 55 + i * 14));
      // shutter bottom half
      for (let si = 0; si < 5; si++) {
        c.strokeStyle = "rgba(0,0,0,0.2)"; c.lineWidth = 1;
        c.beginPath(); c.moveTo(sx, GROUND_Y - 38 + si * 6); c.lineTo(sx + 70, GROUND_Y - 38 + si * 6); c.stroke();
      }
    });
  };

  return {
    id: "street",
    label: "الحارة الشعبية",
    blurb: "بلكونات وغسيل وشبشب بيطير",
    title: ["دبّانة", "الحارة"],
    subtitle: "يا مصر بكرا أحلى ♥",
    overTitle: "انتهت الرحلة!",
    overTitles: ["جتك نيلة!", "يا غتيت ركز!", "اتخبطت!", "راحت الدبانة!", "يا بغل عدي!"],
    strings: {
      play: "يلّا يا معلّم",
      retry: "من تاني",
      menu: "القائمة",
      ready: "استعد يا وحش",
      best: "الرقم الصعب",
    },
    cheers: ["عاش!", "يا وحش!", "أيوة كده!", "جامد!"],
    trail: "180,140,80",
    death: ["255,80,80", "255,220,80", "80,80,80"],
    additive: false,
    sound: "buzz",
    ui: {
      t0: "#fffde0",
      t1: "#e8c060",
      stroke: "#1a0a06",
      glow: "rgba(255,200,80,0.6)",
      p0: "#2a1808",
      p1: "#1a0a04",
      border: "#ffd060",
      band: false,
    },

    background(v: View) {
      const c = v.c;
      // Sky: daytime blue
      const sg = c.createLinearGradient(0, 0, 0, GROUND_Y);
      sg.addColorStop(0, "#6ab8e8"); sg.addColorStop(1, "#badeee");
      c.fillStyle = sg; c.fillRect(-10, -10, W + 20, GROUND_Y + 20);
      // Clouds (thick cartoon)
      const cloudOff = v.bg * 0.07;
      for (const [cx2, cy2, s, sp] of [[60, 60, 1.1, 0.06], [220, 110, 0.9, 0.08], [300, 40, 1.0, 0.05]]) {
        const bx = wrap(cx2 - cloudOff * sp * 10, W + 200) - 90;
        for (const [dx, dy, r] of [[0,0,16],[14,-7,20],[30,-2,17],[14,8,15]]) {
          c.beginPath(); c.arc(bx + dx * s, cy2 + dy * s, r * s, 0, Math.PI * 2);
          c.fillStyle = "#fff"; c.fill();
          c.strokeStyle = "#d0d8e0"; c.lineWidth = 3; c.stroke();
        }
      }
      // Distant Pyramids
      const pOff = v.bg * 0.04;
      for (const [wx, h2, bw] of [[130, 100, 90], [270, 70, 64], [370, 50, 46]]) {
        const sx = wrap(wx - pOff, LOOP);
        if (sx > W + 80) continue;
        c.fillStyle = "#d9b870";
        poly(c, [[sx, GROUND_Y - 100 - h2], [sx - bw, GROUND_Y - 100], [sx + bw, GROUND_Y - 100]]);
        c.fill();
        c.fillStyle = "#c0a050";
        poly(c, [[sx, GROUND_Y - 100 - h2], [sx + bw, GROUND_Y - 100], [sx + 2, GROUND_Y - 100]]);
        c.fill();
        c.strokeStyle = "#a07830"; c.lineWidth = 2;
        poly(c, [[sx, GROUND_Y - 100 - h2], [sx - bw, GROUND_Y - 100], [sx + bw, GROUND_Y - 100]]);
        c.stroke();
      }
      // Minaret
      const mOff = v.bg * 0.09;
      for (const [wx, mh] of [[200, 130], [450, 110]]) {
        const sx = wrap(wx - mOff, LOOP);
        if (sx > W + 20) continue;
        c.fillStyle = "#c8a060";
        c.fillRect(sx - 7, GROUND_Y - 90 - mh, 14, mh + 60);
        c.beginPath(); c.arc(sx, GROUND_Y - 90 - mh, 10, Math.PI, 0); c.closePath();
        c.fillStyle = "#dab870"; c.fill();
        c.strokeStyle = "#a07830"; c.lineWidth = 2; c.stroke();
        c.fillStyle = "#c8a060"; c.fillRect(sx - 11, GROUND_Y - 110, 22, 6);
        c.strokeStyle = OUT; c.lineWidth = 2.5; c.strokeRect(sx - 7, GROUND_Y - 90 - mh, 14, mh + 60);
      }
      // Background buildings
      const bgOff = v.bg * 0.28;
      for (const b of bg_builds) drawBgBuilding(c, b, bgOff, v.t, v);
      // Shops at ground level
      drawShops(c, v.bg * 0.38);
    },

    pillar(v: View, p: PillarView) {
      const c = v.c;
      const bottomTip = p.gapY + p.gap / 2;
      const topTip = p.gapY - p.gap / 2;
      drawPillar(c, p.x, bottomTip, GROUND_Y + 4, p.id, p.pal);
      drawPillar(c, p.x, topTip, -10, p.id + 1, p.pal);
    },

    ground(v: View) {
      const c = v.c;
      // Road
      c.fillStyle = "#4a4540"; c.fillRect(-10, GROUND_Y, W + 20, GROUND_H + 10);
      // Pavement
      c.fillStyle = "#c8b898"; c.fillRect(-10, GROUND_Y, W + 20, 18);
      c.strokeStyle = "rgba(0,0,0,0.25)"; c.lineWidth = 1.5;
      const ts = v.bg % 32;
      c.beginPath();
      for (let x = -32 - ts; x < W + 32; x += 32) {
        c.moveTo(x, GROUND_Y); c.lineTo(x - 8, GROUND_Y + 18);
        c.moveTo(x + 16, GROUND_Y); c.lineTo(x + 8, GROUND_Y + 18);
      }
      c.stroke();
      c.fillStyle = OUT; c.fillRect(-10, GROUND_Y - 2, W + 20, 3);
      // Red/white kerb
      const ks = v.bg % 36;
      for (let x = -36 - ks, i = 0; x < W + 36; x += 18, i++) {
        c.fillStyle = i % 2 ? "#cc3030" : "#f0f0f0";
        c.fillRect(x, GROUND_Y + 18, 18, 7);
        c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = 0.8; c.strokeRect(x, GROUND_Y + 18, 18, 7);
      }
      // Dashed road lines
      c.fillStyle = "#fff8d0";
      const ds = v.bg % 52;
      for (let x = -52 - ds; x < W + 52; x += 52) c.fillRect(x, GROUND_Y + 54, 30, 4);
      // Animals and street life
      const animals = [
        { x: 90, kind: "dog" },
        { x: 230, kind: "cat" },
        { x: 380, kind: "chicken" },
        { x: 510, kind: "garbage" },
        { x: 650, kind: "tea" },
      ];
      animals.forEach(an => {
        const ax = wrap(an.x - v.bg * 0.9, LOOP + 80) - 40;
        if (ax > W + 50) return;
        const ay = GROUND_Y + 23;
        if (an.kind === "dog") drawDog(c, ax, ay, v.t);
        else if (an.kind === "cat") drawCat(c, ax + 10, ay + 5, v.t);
        else if (an.kind === "chicken") drawChicken(c, ax, ay + 5, v.t);
        else if (an.kind === "garbage") drawGarbage(c, ax + 10, ay + 10, v.t);
        else drawTeaMan(c, ax, ay, v.t);
      });
      // Tuk Tuk
      const tx = wrap(540 - v.bg * 1.6, LOOP + 80) - 40;
      drawTukTuk(c, tx, GROUND_Y + 76);
    },

    character(v: View, x: number, y: number, rot: number, phase: number, dead: boolean) {
      const c = v.c;
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      const f = Math.sin(phase * 1.1);
      // wings (transparent white, thick outlines)
      for (const side of [-1, 1]) {
        c.beginPath();
        c.ellipse(-6, -7, 14, 6, side * 0.35 + f * side * 0.3, 0, Math.PI * 2);
        c.fillStyle = "rgba(255,255,255,0.45)"; c.fill();
        c.strokeStyle = OUT; c.lineWidth = 2.4; c.stroke();
        c.strokeStyle = "rgba(200,220,255,0.6)"; c.lineWidth = 1.2; c.stroke();
      }
      // abdomen
      c.beginPath(); c.ellipse(-10, 3, 10, 7, 0.1, 0, Math.PI * 2);
      c.fillStyle = "#2a2a30"; c.fill();
      c.strokeStyle = OUT; c.lineWidth = 2.6; c.stroke();
      c.strokeStyle = "#ffd23f"; c.lineWidth = 1.6;
      for (const ya of [-2, 3, 7]) {
        c.beginPath(); c.arc(-10, ya, 7, 2.3, 3.9); c.stroke();
      }
      // thorax
      c.beginPath(); c.ellipse(0, 0, 10, 8, 0, 0, Math.PI * 2);
      c.fillStyle = "#333340"; c.fill();
      c.strokeStyle = OUT; c.lineWidth = 2.6; c.stroke();
      // legs
      c.strokeStyle = OUT; c.lineWidth = 2.2; c.lineCap = "round";
      const sw = dead ? 0 : Math.sin(v.t * 0.3) * 2;
      for (let i = 0; i < 3; i++) {
        const lx = -6 + i * 5;
        c.beginPath(); c.moveTo(lx, 5);
        c.lineTo(lx + (i - 1) * 3 - 1, 11 + sw * (i % 2 ? 1 : -1));
        c.lineTo(lx + (i - 1) * 6 - 2, 16 + sw * (i % 2 ? -1 : 1));
        c.stroke();
      }
      // head
      c.beginPath(); c.arc(10, 0, 9.5, 0, Math.PI * 2);
      c.fillStyle = "#333340"; c.fill();
      c.strokeStyle = OUT; c.lineWidth = 2.6; c.stroke();
      // big round eyes (the key feature of this fly)
      for (const [ex, ey] of [[7, -5], [14, -5]]) {
        c.beginPath(); c.arc(ex, ey, 7, 0, Math.PI * 2);
        c.fillStyle = "#fff"; c.fill();
        c.strokeStyle = OUT; c.lineWidth = 2.6; c.stroke();
        if (dead) {
          c.strokeStyle = "#1a0a06"; c.lineWidth = 2;
          c.beginPath(); c.moveTo(ex - 3, ey - 3); c.lineTo(ex + 3, ey + 3); c.stroke();
          c.beginPath(); c.moveTo(ex + 3, ey - 3); c.lineTo(ex - 3, ey + 3); c.stroke();
        } else {
          const look = Math.sin(v.t * 0.07) * 2;
          c.fillStyle = "#cc0000"; c.beginPath(); c.arc(ex + look * 0.3, ey, 3.5, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#000"; c.beginPath(); c.arc(ex + look * 0.3, ey, 1.5, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#fff"; c.beginPath(); c.arc(ex + look * 0.3 + 1, ey - 1.5, 0.9, 0, Math.PI * 2); c.fill();
        }
      }
      // dangling red tongue
      c.beginPath(); c.moveTo(16, 2);
      const tl = 7 + Math.sin(v.t * 0.22) * 3;
      c.quadraticCurveTo(23, 2, 21, tl);
      c.quadraticCurveTo(18, tl + 3, 14, tl - 2);
      c.fillStyle = "#ff2222"; c.fill();
      c.strokeStyle = OUT; c.lineWidth = 1.8; c.stroke();
      if (dead) {
        // flies around when dead
        c.strokeStyle = OUT; c.lineWidth = 1.5; c.setLineDash([4, 3]);
        c.beginPath(); c.arc(0, 0, 22, 0, Math.PI * 2); c.stroke();
        c.setLineDash([]);
        for (let i = 0; i < 5; i++) {
          const a = (v.t * 0.05 + i * 1.26) % (Math.PI * 2);
          c.fillStyle = "#2a2a30";
          c.beginPath(); c.arc(Math.cos(a) * 22, Math.sin(a) * 22, 1.5, 0, Math.PI * 2); c.fill();
        }
      }
      c.restore();
    },

    hit(p: PillarView) {
      return {
        bottom: pillarPoints(p.x, p.gapY + p.gap / 2, GROUND_Y + 4),
        top: pillarPoints(p.x, p.gapY - p.gap / 2, -10),
      };
    },
  };
}
