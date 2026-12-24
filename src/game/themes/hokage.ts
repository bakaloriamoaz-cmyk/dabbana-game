import backgroundUrl from "../../assets/hokage/background.webp";
import spritesUrl from "../../assets/hokage/sprites.webp";
import { picture } from "../art";
import { GROUND_H, GROUND_Y, W, mulberry, wrap, type PillarView, type Theme, type View } from "../common";

// ─────────── "Hokage mountain": painted anime village (fan art) ───────────
// Made of pictures. Both files are inlined into the build, so the game stays a single offline file.

/** Where each piece sits in sprites.webp: [x, y, width, height]. */
const SPRITES = {
  ledge: [2, 2, 750, 46],
  bush: [2, 52, 700, 183],
  hero: [2, 239, 280, 143],
  dead: [286, 239, 280, 143],
  body: [570, 239, 139, 277],
} as const;
// one cap colour per palette (red, blue, green, gold), for the hanging and the standing pipe
const CAPS_TOP = [2, 169, 336, 503].map((x) => [x, 520, 163, 95] as const);
const CAPS_BOTTOM = [2, 166, 330, 494].map((x) => [x, 619, 160, 87] as const);

const S = 0.4144; // picture pixels -> game units
const PIPE_W = 67;
const BODY_W = SPRITES.body[2] * S;
const BODY_H = SPRITES.body[3] * S; // one repeat: bare concrete + the plate with the symbol
const CAP_TOP_H = 95 * S;
const CAP_BOTTOM_H = 87 * S;

const BG_W = 480; // the background picture repeats seamlessly at this width
const BG_START = 146; // so the menu opens on the stone faces
const HERO_W = 90;
const HERO_H = (HERO_W * SPRITES.hero[3]) / SPRITES.hero[2];
const WAVES = 14; // pictures in one ripple of the flames
const PILLAR_H = 490; // longer than any pillar on screen
const LEDGE_W = SPRITES.ledge[2] * S;
const SAND_LOOP = LEDGE_W * 2;
const SAND_H = GROUND_H + 11;
const BUSH_LOOP = 410;

/** Pipe outline: a rounded cap, then the narrower body. tipY is the cap edge, baseY the far end. */
function pipePoints(x: number, tipY: number, baseY: number, capH: number): number[][] {
  const d = baseY > tipY ? 1 : -1;
  const y = (o: number) => tipY + d * o;
  return [
    [x + 5, baseY],
    [x + 5, y(capH)],
    [x, y(capH - 1)],
    [x, y(4)],
    [x + 12, y(1.3)],
    [x + PIPE_W / 2, tipY],
    [x + PIPE_W - 12, y(1.3)],
    [x + PIPE_W, y(4)],
    [x + PIPE_W, y(capH - 1)],
    [x + PIPE_W - 5, y(capH)],
    [x + PIPE_W - 5, baseY],
  ];
}

type Piece = readonly [number, number, number, number];

/** Sand under the stone ledge, for one loop. */
function paintSand(c: CanvasRenderingContext2D, img: HTMLImageElement) {
  const r = mulberry(31);
  const g = c.createLinearGradient(0, 12, 0, SAND_H);
  g.addColorStop(0, "#e2904e");
  g.addColorStop(0.16, "#f5aa66");
  g.addColorStop(0.55, "#fbb974");
  g.addColorStop(1, "#ea9c59");
  c.fillStyle = g;
  c.fillRect(0, 0, SAND_LOOP, SAND_H);
  const spot = (x: number, y: number, w: number, h: number) => {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  };
  // wind-swept bands
  for (let i = 0; i < 26; i++) {
    const w = 16 + r() * 44;
    spot(w + r() * (SAND_LOOP - w * 2), 26 + r() * (SAND_H - 30), w, 0.9 + r() * 2.4);
    c.fillStyle = i % 2 ? "rgba(255,226,168,0.34)" : "rgba(196,112,52,0.2)";
    c.fill();
  }
  for (let i = 0; i < 900; i++) {
    c.fillStyle = r() < 0.5 ? "rgba(255,238,196,0.34)" : "rgba(150,78,34,0.26)";
    c.fillRect(r() * SAND_LOOP, 21 + r() * (SAND_H - 21), 0.7 + r() * 1.3, 0.6 + r() * 0.6);
  }
  // cracks, each with a sunlit lip
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const [dx, color, width] of [
    [1.1, "rgba(255,232,180,0.8)", 1.1],
    [0, "#a9632f", 1.3],
  ] as const) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    for (let x = 0; x < SAND_LOOP; x += LEDGE_W) {
      for (const [cx, dy] of [
        [70, 0],
        [205, 8],
        [262, 34],
      ]) {
        const y = 20 + dy;
        c.moveTo(x + cx + dx, y);
        c.lineTo(x + cx - 5 + dx, y + 9);
        c.lineTo(x + cx - 2 + dx, y + 16);
        c.lineTo(x + cx - 11 + dx, y + 29);
        c.moveTo(x + cx - 2 + dx, y + 16);
        c.lineTo(x + cx + 6 + dx, y + 21);
      }
    }
    c.stroke();
  }
  // stones and dry grass
  for (let i = 0; i < 22; i++) {
    const x = 8 + r() * (SAND_LOOP - 16);
    const y = 30 + r() * (SAND_H - 36);
    const k = 1 + r() * 2.2;
    spot(x + k * 0.5, y + k * 0.55, k * 1.7, k * 0.6);
    c.fillStyle = "rgba(120,60,26,0.38)";
    c.fill();
    spot(x, y, k * 1.35, k * 0.85);
    c.fillStyle = i % 3 ? "#c98a56" : "#b0a293";
    c.fill();
    spot(x - k * 0.3, y - k * 0.3, k * 0.7, k * 0.32);
    c.fillStyle = "rgba(255,240,208,0.6)";
    c.fill();
  }
  c.lineWidth = 1.1;
  for (let i = 0; i < 9; i++) {
    const x = 14 + r() * (SAND_LOOP - 28);
    const y = 34 + r() * (SAND_H - 42);
    for (let k = -2; k <= 2; k++) {
      c.strokeStyle = k % 2 ? "#6d8b35" : "#93ac49";
      c.beginPath();
      c.moveTo(x + k * 0.8, y);
      c.quadraticCurveTo(x + k * 1.4, y - 5, x + k * 3, y - 6 - (2 - Math.abs(k)) * 1.6);
      c.stroke();
    }
  }
  const h = SPRITES.ledge[3] * S;
  const shade = c.createLinearGradient(0, h - 1, 0, h + 9);
  shade.addColorStop(0, "rgba(112,50,18,0.5)");
  shade.addColorStop(1, "rgba(112,50,18,0)");
  c.fillStyle = shade;
  c.fillRect(0, h - 1, SAND_LOOP, 10);
  for (let x = 0; x < SAND_LOOP; x += LEDGE_W) c.drawImage(img, ...SPRITES.ledge, x, 0, LEDGE_W + 0.4, h);
}

/** A whole pillar with its tip at y = 0 (standing) or y = PILLAR_H (hanging). */
function paintPillar(c: CanvasRenderingContext2D, img: HTMLImageElement, pal: number, hangs: boolean) {
  const x = (PIPE_W - BODY_W) / 2;
  const capH = hangs ? CAP_TOP_H : CAP_BOTTOM_H;
  const body = SPRITES.body;
  if (hangs) {
    // laid out upwards from the cap: a short bare piece, then whole plates
    const end = PILLAR_H - capH + 5;
    c.drawImage(img, body[0], body[1], body[2], 16 / S, x, end - 16, BODY_W, 16);
    for (let y = end - 16 - BODY_H; y > -BODY_H; y -= BODY_H) c.drawImage(img, ...body, x, y, BODY_W, BODY_H + 0.4);
  } else for (let y = capH - 4; y < PILLAR_H; y += BODY_H) c.drawImage(img, ...body, x, y, BODY_W, BODY_H + 0.4);

  const cap = hangs ? PILLAR_H - capH : 0;
  c.globalCompositeOperation = "source-atop";
  // the cap throws its shade on the concrete
  const s = hangs ? c.createLinearGradient(0, cap + 3, 0, cap - 12) : c.createLinearGradient(0, capH - 3, 0, capH + 12);
  s.addColorStop(0, "rgba(38,22,30,0.55)");
  s.addColorStop(1, "rgba(38,22,30,0)");
  c.fillStyle = s;
  c.fillRect(0, hangs ? cap - 12 : 0, PIPE_W, capH + 12);
  c.globalCompositeOperation = "source-over";
  c.drawImage(img, ...((hangs ? CAPS_TOP : CAPS_BOTTOM)[pal] as Piece), 0, cap, PIPE_W, capH);

  // rounded by the sun on the left
  c.globalCompositeOperation = "source-atop";
  const g = c.createLinearGradient(3, 0, PIPE_W - 3, 0);
  g.addColorStop(0, "rgba(40,22,40,0.16)");
  g.addColorStop(0.17, "rgba(255,246,214,0.3)");
  g.addColorStop(0.42, "rgba(255,246,214,0)");
  g.addColorStop(0.62, "rgba(44,26,56,0.05)");
  g.addColorStop(1, "rgba(44,26,56,0.44)");
  c.fillStyle = g;
  c.fillRect(0, 0, PIPE_W, PILLAR_H);
}

export function createHokageTheme(): Theme {
  const background = picture(backgroundUrl);
  const sprites = picture(spritesUrl);
  const r = mulberry(9);
  const leaves = Array.from({ length: 9 }, (_, i) => ({ x: r() * 460, y: r() * 560, near: 0.5 + r() * 0.6, ph: r() * 6, color: i % 3 }));

  return {
    id: "hokage",
    label: "قرية النينجا",
    blurb: "نينجا نار فوق القرية والجبل",
    pillarWidth: PIPE_W,
    title: ["قرية", "النينجا"],
    subtitle: "طير يا نينجا!",
    overTitle: "النار انطفت!",
    overTitles: ["النار انطفت!", "وقعت يا نينجا!", "التشاكرا خلصت!", "ارجع اتدرّب تاني!"],
    strings: {
      play: "يلّا يا نينجا",
      ready: "استعد يا نينجا",
    },
    trail: "255,150,40",
    zenith: "46,138,232",
    death: ["255,220,90", "255,140,40", "230,60,30", "90,80,80"],
    additive: false,
    ui: {
      t0: "#fff3a0",
      t1: "#ff8a1e",
      stroke: "#0a0606",
      glow: "rgba(0,0,0,0)",
      p0: "#7a1f1a",
      p1: "#2e0d0c",
      border: "#f0b84a",
      band: false,
    },

    background(v: View) {
      const { c, art } = v;
      const img = background();
      if (!img) {
        c.fillStyle = "#3a9ff7";
        c.fillRect(-10, -10, W + 20, GROUND_Y + 20);
        return;
      }
      art.strip(c, "village", v.bg * 0.25 + BG_START, -10, BG_W, GROUND_Y + 18, (g) => {
        g.drawImage(img, 0, 0, BG_W, GROUND_Y + 18);
        // evening light from the top corner, and a little haze low down so the pillars stand out
        const l = g.createLinearGradient(0, 0, 0, GROUND_Y);
        l.addColorStop(0, "rgba(16,92,214,0.22)");
        l.addColorStop(0.4, "rgba(255,236,180,0)");
        l.addColorStop(0.62, "rgba(255,226,170,0.12)");
        l.addColorStop(1, "rgba(190,226,255,0.24)");
        g.fillStyle = l;
        g.fillRect(0, 0, BG_W, GROUND_Y + 18);
      });
      const bits = sprites();
      if (!bits) return;
      // a darker row of trees between the village and the pillars
      art.strip(c, "trees", v.bg * 0.55, GROUND_Y - 66, BUSH_LOOP, 72, (g) => {
        const [, , bw, bh] = SPRITES.bush;
        for (const [x, k, y] of [
          [-150, 0.36, 10],
          [40, 0.4, 0],
          [220, 0.34, 14],
          [BUSH_LOOP - 150, 0.36, 10],
          [BUSH_LOOP + 40, 0.4, 0],
        ]) {
          g.drawImage(bits, ...SPRITES.bush, x, y, bw * k, bh * k);
        }
        g.globalCompositeOperation = "source-atop";
        const t = g.createLinearGradient(0, 0, 0, 72);
        t.addColorStop(0, "rgba(120,190,170,0.3)");
        t.addColorStop(1, "rgba(14,56,60,0.62)");
        g.fillStyle = t;
        g.fillRect(0, 0, BUSH_LOOP, 72);
      });
    },

    pillar(v: View, p: PillarView) {
      const { c, art } = v;
      const img = sprites();
      if (!img) return;
      const pal = p.pal % CAPS_TOP.length;
      art.stamp(c, `stand|${pal}`, p.x, p.gapY + p.gap / 2, PIPE_W, PILLAR_H, (g) => paintPillar(g, img, pal, false));
      art.stamp(c, `hang|${pal}`, p.x, p.gapY - p.gap / 2 - PILLAR_H, PIPE_W, PILLAR_H, (g) => paintPillar(g, img, pal, true));
    },

    ground(v: View) {
      const { c, art } = v;
      const img = sprites();
      if (!img) {
        c.fillStyle = "#f8ae69";
        c.fillRect(-10, GROUND_Y, W + 20, GROUND_H + 10);
        return;
      }
      // bushes in front of the pillars, darker at the foot
      art.strip(c, "bushes", v.bg, GROUND_Y - 44, BUSH_LOOP, 52, (g) => {
        const [, , bw, bh] = SPRITES.bush;
        for (let i = -2; i < 3; i++) {
          const k = i % 2 ? 0.4 : 0.36;
          g.drawImage(img, ...SPRITES.bush, i * (BUSH_LOOP / 2), i % 2 ? 6 : 0, bw * k, bh * k);
        }
        g.globalCompositeOperation = "source-atop";
        const t = g.createLinearGradient(0, 0, 0, 48);
        t.addColorStop(0, "rgba(255,244,150,0.2)");
        t.addColorStop(0.4, "rgba(255,244,150,0)");
        t.addColorStop(1, "rgba(8,34,30,0.5)");
        g.fillStyle = t;
        g.fillRect(0, 0, BUSH_LOOP, 52);
      });
      art.strip(c, "sand", v.bg, GROUND_Y - 1, SAND_LOOP, SAND_H, (g) => paintSand(g, img));

      // leaves carried by the wind
      for (const l of leaves) {
        const x = wrap(l.x - v.bg * l.near - v.t * 0.5, W + 60) - 30;
        const y = wrap(l.y + v.t * 0.32 * l.near, GROUND_Y + 40) - 20 + Math.sin(v.t * 0.03 + l.ph) * 14;
        const turn = Math.floor(wrap(v.t * 0.06 + l.ph, 6.28) / 0.785);
        art.stamp(c, `leaf|${l.color}|${turn}`, x - 7, y - 7, 14, 14, (g) => {
          g.translate(7, 7);
          g.rotate(turn * 0.785);
          g.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(turn * 0.785)));
          g.beginPath();
          g.moveTo(-6, 0);
          g.quadraticCurveTo(-1, -5, 6, 0);
          g.quadraticCurveTo(-1, 5, -6, 0);
          g.fillStyle = ["#62a83a", "#9cc544", "#e08a35"][l.color];
          g.fill();
          g.lineWidth = 0.8;
          g.strokeStyle = "rgba(24,48,18,0.75)";
          g.stroke();
          g.beginPath();
          g.moveTo(-5, 0);
          g.lineTo(4, 0);
          g.stroke();
        });
      }
    },

    character(v: View, x: number, y: number, rot: number, _phase: number, dead: boolean) {
      const { c, art } = v;
      const img = sprites();
      if (!img) return;
      const wave = dead ? 0 : Math.floor(v.t / 1.6) % WAVES;
      if (!dead) {
        // warm light around the flames
        c.globalCompositeOperation = "lighter";
        art.glow(c, "255,140,40", x - 20, y, 52 + Math.sin(v.t * 0.2) * 3, 0.5);
        art.glow(c, "255,205,90", x + 4, y - 2, 28, 0.32);
        c.globalCompositeOperation = "source-over";
      }
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      const pad = 5;
      const s: Piece = dead ? SPRITES.dead : SPRITES.hero;
      art.stamp(c, dead ? "hero-dead" : `hero|${wave}`, -HERO_W * 0.77, -HERO_H * 0.6 - pad, HERO_W, HERO_H + pad * 2, (g) => {
        if (dead) {
          g.drawImage(img, ...s, 0, pad, HERO_W, HERO_H);
          return;
        }
        // built from thin strips so the flames ripple towards the tail while the face stays still
        const n = 45;
        for (let i = 0; i < n; i++) {
          const tail = 1 - i / n;
          const dy = Math.sin((wave / WAVES) * Math.PI * 2 + i * 0.244) * tail * tail * 3.4;
          g.drawImage(img, s[0] + (i * s[2]) / n, s[1], s[2] / n, s[3], (i * HERO_W) / n, pad + dy, HERO_W / n + 0.25, HERO_H);
        }
      });
      c.restore();
    },

    hit(p: PillarView) {
      return {
        bottom: pipePoints(p.x, p.gapY + p.gap / 2, GROUND_Y + 4, CAP_BOTTOM_H),
        top: pipePoints(p.x, p.gapY - p.gap / 2, -10, CAP_TOP_H),
      };
    },
  };
}
