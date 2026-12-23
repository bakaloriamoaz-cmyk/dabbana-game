import {
  GROUND_H,
  GROUND_Y,
  H,
  LOOP,
  PILLAR_W,
  W,
  drawHills,
  hillY,
  mulberry,
  poly,
  wrap,
  type PillarView,
  type Theme,
  type View,
} from "../common";

// ─────────── "Glowing moth": a little firefly-moth between crystal spires ───────────

const PALETTES = [
  { dark: "#0a4d5c", mid: "#12a3a0", light: "#7bf2d6", edge: "#d2fff2", glow: "110,255,220" },
  { dark: "#3d1678", mid: "#7d46d6", light: "#cfa9ff", edge: "#f1e4ff", glow: "190,140,255" },
  { dark: "#7a3210", mid: "#e0802a", light: "#ffd07a", edge: "#fff0cf", glow: "255,190,100" },
  { dark: "#7a123f", mid: "#d93f78", light: "#ffb0cf", edge: "#ffe3ee", glow: "255,130,180" },
];
type Pal = (typeof PALETTES)[number];

/** Outline of one crystal spike. tipY is the sharp end, baseY the end buried in the scenery. */
function spikePoints(x: number, tipY: number, baseY: number): number[][] {
  const d = baseY > tipY ? 1 : -1;
  return [
    [x, baseY],
    [x + 3, tipY + d * 66],
    [x + PILLAR_W * 0.38, tipY],
    [x + PILLAR_W * 0.74, tipY + d * 24],
    [x + PILLAR_W - 2, tipY + d * 72],
    [x + PILLAR_W, baseY],
  ];
}

export function createMothTheme(): Theme {
  const rnd = mulberry(11);
  const stars = Array.from({ length: 90 }, () => ({ x: rnd() * W, y: rnd() * GROUND_Y * 0.62, r: 0.5 + rnd() * 1.2, ph: rnd() * 6.28 }));
  const flies = Array.from({ length: 18 }, () => ({ x: rnd() * (W + 12), y: 200 + rnd() * (GROUND_Y - 230), ph: rnd() * 6.28, sp: 0.1 + rnd() * 0.25 }));

  const drawSpike = (c: CanvasRenderingContext2D, x: number, tipY: number, baseY: number, pal: Pal) => {
    const pts = spikePoints(x, tipY, baseY);
    const d = baseY > tipY ? 1 : -1;
    const tx = pts[2][0];
    const x2 = pts[3][0];
    c.save();
    c.shadowColor = `rgba(${pal.glow},0.65)`;
    c.shadowBlur = 16;
    poly(c, pts);
    c.fillStyle = pal.dark;
    c.fill();
    c.shadowBlur = 0;
    c.clip();
    poly(c, [[x, baseY], pts[1], pts[2], [tx, baseY]]);
    c.fillStyle = pal.dark;
    c.fill();
    poly(c, [[tx, baseY], pts[2], pts[3], [x2, baseY]]);
    c.fillStyle = pal.mid;
    c.fill();
    poly(c, [[x2, baseY], pts[3], pts[4], pts[5]]);
    c.fillStyle = pal.light;
    c.globalAlpha = 0.9;
    c.fill();
    c.globalAlpha = 1;
    poly(c, [pts[2], pts[3], [tx + (x2 - tx) * 0.45, tipY + d * 46]]);
    c.fillStyle = "rgba(255,255,255,0.2)";
    c.fill();
    const sg = c.createLinearGradient(0, tipY, 0, baseY);
    sg.addColorStop(0, "rgba(10,0,30,0)");
    sg.addColorStop(1, "rgba(10,0,30,0.6)");
    c.fillStyle = sg;
    c.fillRect(x - 4, Math.min(tipY, baseY), PILLAR_W + 8, Math.abs(baseY - tipY));
    c.strokeStyle = "rgba(255,255,255,0.3)";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(tx, tipY);
    c.lineTo(tx, baseY);
    c.moveTo(x2, pts[3][1]);
    c.lineTo(x2, baseY);
    c.stroke();
    c.restore();
    c.save();
    poly(c, pts);
    c.strokeStyle = pal.edge;
    c.globalAlpha = 0.8;
    c.lineWidth = 1.6;
    c.lineJoin = "round";
    c.stroke();
    c.restore();
  };

  const wing = (c: CanvasRenderingContext2D, ang: number, c0: string, c1: string) => {
    c.save();
    c.translate(-2, -3);
    c.rotate(ang);
    const g = c.createLinearGradient(0, 0, -34, -24);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(-4, -14, -20, -34, -34, -24);
    c.bezierCurveTo(-40, -14, -22, -2, 0, 0);
    c.closePath();
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 1;
    c.strokeStyle = "rgba(255,255,255,0.6)";
    c.stroke();
    c.fillStyle = "rgba(60,20,110,0.55)";
    c.beginPath();
    c.arc(-24, -16, 4, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.85)";
    c.beginPath();
    c.arc(-25, -17, 1.3, 0, Math.PI * 2);
    c.fill();
    c.restore();
  };

  return {
    id: "moth",
    label: "العثّة المضيئة",
    blurb: "ليل بنفسجي وكريستال بيلمع",
    title: ["العثّة", "المضيئة"],
    subtitle: "رحلة صغيرة منوّرة",
    overTitle: "انطفى النور!",
    cheers: [],
    trail: "255,226,120",
    death: ["255,240,200", "255,160,210", "255,210,110", "190,160,255"],
    additive: true,
    sound: "soft",
    ui: {
      t0: "#fff7d1",
      t1: "#ff9ccd",
      stroke: "#2a0f55",
      glow: "rgba(255,200,140,0.7)",
      p0: "#35195f",
      p1: "#190b3d",
      border: "rgba(255,220,160,0.55)",
      band: false,
    },

    background(v: View) {
      const c = v.c;
      const g = c.createLinearGradient(0, 0, 0, GROUND_Y);
      g.addColorStop(0, "#120a30");
      g.addColorStop(0.4, "#3a1a66");
      g.addColorStop(0.72, "#a8467c");
      g.addColorStop(1, "#ffb067");
      c.fillStyle = g;
      c.fillRect(-20, -20, W + 40, GROUND_Y + 40);

      for (const s of stars) {
        const sx = wrap(s.x - v.bg * 0.03, W);
        const a = 0.45 + 0.55 * Math.sin(v.t * 0.04 + s.ph) * 0.5 + 0.25;
        c.fillStyle = `rgba(255,248,230,${Math.max(0.1, Math.min(1, a)) * (1 - s.y / (GROUND_Y * 0.75))})`;
        c.beginPath();
        c.arc(sx, s.y, s.r, 0, Math.PI * 2);
        c.fill();
      }

      const MX = 292;
      const MY = 330;
      c.save();
      c.globalCompositeOperation = "lighter";
      const mg = c.createRadialGradient(MX, MY, 10, MX, MY, 130);
      mg.addColorStop(0, "rgba(255,235,190,0.4)");
      mg.addColorStop(1, "rgba(255,235,190,0)");
      c.fillStyle = mg;
      c.fillRect(MX - 140, MY - 140, 280, 280);
      c.restore();
      const md = c.createRadialGradient(MX - 8, MY - 8, 4, MX, MY, 36);
      md.addColorStop(0, "#fffbe8");
      md.addColorStop(1, "#f1dcae");
      c.fillStyle = md;
      c.beginPath();
      c.arc(MX, MY, 34, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "rgba(190,150,110,0.25)";
      for (const [dx, dy, r] of [
        [-10, -8, 7],
        [9, 6, 9],
        [-6, 14, 4.5],
        [14, -14, 3.5],
      ]) {
        c.beginPath();
        c.arc(MX + dx, MY + dy, r, 0, Math.PI * 2);
        c.fill();
      }

      c.save();
      c.fillStyle = "rgba(255,170,200,0.07)";
      for (let i = 0; i < 4; i++) {
        const mx = wrap(i * 170 - v.bg * 0.12, W + 240) - 120;
        c.beginPath();
        c.ellipse(mx, 250 + i * 46, 110, 13, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();

      drawHills(c, v.bg * 0.12, GROUND_Y - 118, 34, "#4a2272", 1.3);
      const off = (v.bg * 0.32) % LOOP;
      drawHills(c, v.bg * 0.32, GROUND_Y - 62, 20, "#2b1356", 4.1);
      c.fillStyle = "#1d0d42";
      for (let i = 0; i < 17; i++) {
        const wx = i * 45 + ((i * 37) % 17);
        const sx = wrap(wx - off, LOOP);
        if (sx > W + 24) continue;
        const ty = hillY(wx, GROUND_Y - 62, 20, 4.1) + 2;
        const h = 34 + ((i * 13) % 12);
        for (let k = 0; k < 3; k++) {
          const w = 11 - k * 2.5;
          const yy = ty - k * (h * 0.27);
          c.beginPath();
          c.moveTo(sx, yy - h * 0.42);
          c.lineTo(sx + w, yy);
          c.lineTo(sx - w, yy);
          c.closePath();
          c.fill();
        }
      }

      c.save();
      c.globalCompositeOperation = "lighter";
      for (const f of flies) {
        const fx = wrap(f.x - (v.t * f.sp + v.bg * 0.08), W + 12) - 6;
        const fy = f.y + Math.sin(v.t * 0.02 + f.ph) * 7;
        const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(v.t * 0.05 + f.ph));
        const fg = c.createRadialGradient(fx, fy, 0, fx, fy, 7);
        fg.addColorStop(0, `rgba(255,240,150,${a})`);
        fg.addColorStop(1, "rgba(255,240,150,0)");
        c.fillStyle = fg;
        c.fillRect(fx - 7, fy - 7, 14, 14);
      }
      c.restore();
    },

    pillar(v: View, p: PillarView) {
      const c = v.c;
      const pal = PALETTES[p.pal % PALETTES.length];
      const pulse = 0.75 + 0.25 * Math.sin(v.t * 0.06);
      const bottomTip = p.gapY + p.gap / 2;
      const topTip = p.gapY - p.gap / 2;
      drawSpike(c, p.x, bottomTip, GROUND_Y + 4, pal);
      drawSpike(c, p.x, topTip, -6, pal);
      c.save();
      c.globalCompositeOperation = "lighter";
      for (const ty of [bottomTip, topTip]) {
        const tx = p.x + PILLAR_W * 0.38;
        const g = c.createRadialGradient(tx, ty, 0, tx, ty, 30);
        g.addColorStop(0, `rgba(${pal.glow},${0.5 * pulse})`);
        g.addColorStop(1, `rgba(${pal.glow},0)`);
        c.fillStyle = g;
        c.fillRect(tx - 30, ty - 30, 60, 60);
      }
      c.restore();
    },

    ground(v: View) {
      const c = v.c;
      const g = c.createLinearGradient(0, GROUND_Y, 0, H);
      g.addColorStop(0, "#3b2268");
      g.addColorStop(1, "#150a33");
      c.fillStyle = g;
      c.fillRect(-20, GROUND_Y, W + 40, GROUND_H + 20);
      const sc = v.bg % 36;
      c.fillStyle = "rgba(10,0,30,0.22)";
      for (let x = -36 - sc; x < W + 36; x += 36) {
        c.beginPath();
        c.moveTo(x, GROUND_Y + 8);
        c.lineTo(x + 18, GROUND_Y + 8);
        c.lineTo(x + 6, GROUND_Y + 30);
        c.lineTo(x - 12, GROUND_Y + 30);
        c.closePath();
        c.fill();
      }
      const mg = c.createLinearGradient(0, GROUND_Y - 2, 0, GROUND_Y + 8);
      mg.addColorStop(0, "#9bffe0");
      mg.addColorStop(1, "#1fa58f");
      c.save();
      c.shadowColor = "rgba(120,255,220,0.7)";
      c.shadowBlur = 12;
      c.fillStyle = mg;
      c.fillRect(-20, GROUND_Y - 2, W + 40, 8);
      c.restore();
      const gs = v.bg % 14;
      c.fillStyle = "#58e0be";
      for (let i = -1; i < W / 14 + 2; i++) {
        const bx = i * 14 - gs;
        const hh = 5 + (((i + Math.floor(v.bg / 14)) * 7) % 5);
        c.beginPath();
        c.moveTo(bx, GROUND_Y - 1);
        c.lineTo(bx + 3, GROUND_Y - 1 - hh);
        c.lineTo(bx + 6, GROUND_Y - 1);
        c.closePath();
        c.fill();
      }
      const ms = v.bg % 96;
      for (let x = -96 - ms; x < W + 96; x += 96) {
        const mx = x + 40;
        const a = 0.6 + 0.4 * Math.sin(v.t * 0.05 + x * 0.1);
        c.fillStyle = "rgba(255,230,180,0.55)";
        c.fillRect(mx - 1.5, GROUND_Y + 44, 3, 9);
        c.save();
        c.shadowColor = "rgba(255,150,210,0.9)";
        c.shadowBlur = 10;
        c.fillStyle = `rgba(255,140,200,${a})`;
        c.beginPath();
        c.ellipse(mx, GROUND_Y + 44, 7, 4.5, 0, Math.PI, 0);
        c.fill();
        c.restore();
      }
    },

    character(v: View, x: number, y: number, rot: number, phase: number, dead: boolean) {
      const c = v.c;
      const f = Math.sin(phase * 0.3);
      c.save();
      c.translate(x, y);
      c.rotate(dead ? rot * 0.8 : rot);
      const pulse = 0.85 + Math.sin(v.t * 0.12) * 0.15;
      c.save();
      c.globalCompositeOperation = "lighter";
      const hg = c.createRadialGradient(-10, 3, 0, -10, 3, 36 * pulse);
      hg.addColorStop(0, "rgba(255,236,140,0.75)");
      hg.addColorStop(1, "rgba(255,200,80,0)");
      c.fillStyle = hg;
      c.fillRect(-50, -34, 80, 80);
      c.restore();
      wing(c, -0.1 + f * 0.65, "rgba(150,110,235,0.9)", "rgba(90,60,190,0.75)");
      const bg = c.createLinearGradient(0, -9, 0, 9);
      bg.addColorStop(0, "#fffbe6");
      bg.addColorStop(1, "#f0c98a");
      c.fillStyle = bg;
      c.beginPath();
      c.ellipse(0, 0, 11, 8, 0, 0, Math.PI * 2);
      c.fill();
      c.save();
      c.shadowColor = "rgba(255,230,90,1)";
      c.shadowBlur = 12;
      c.fillStyle = "#ffe56a";
      c.beginPath();
      c.ellipse(-10, 2, 7, 5, 0.2, 0, Math.PI * 2);
      c.fill();
      c.restore();
      c.fillStyle = "#fff6d8";
      c.beginPath();
      c.arc(10, -1, 6.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#2a1148";
      c.beginPath();
      c.arc(12, -2, 2.7, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(12.9, -2.9, 0.95, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#ffe9b8";
      c.lineWidth = 1.4;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(12, -6);
      c.quadraticCurveTo(18, -16, 23, -14);
      c.moveTo(9, -6);
      c.quadraticCurveTo(10, -17, 16, -19);
      c.stroke();
      c.fillStyle = "#fff6c0";
      c.beginPath();
      c.arc(23, -14, 1.5, 0, Math.PI * 2);
      c.arc(16, -19, 1.5, 0, Math.PI * 2);
      c.fill();
      wing(c, -0.25 + f * 0.75, "rgba(255,205,240,0.95)", "rgba(199,139,255,0.85)");
      c.restore();
    },

    hit(p: PillarView) {
      return {
        bottom: spikePoints(p.x, p.gapY + p.gap / 2, GROUND_Y + 4),
        top: spikePoints(p.x, p.gapY - p.gap / 2, -6),
      };
    },
  };
}
