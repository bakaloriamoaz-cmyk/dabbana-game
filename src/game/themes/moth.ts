import farUrl from "../../assets/moth/far.webp";
import groundUrl from "../../assets/moth/ground.webp";
import nearUrl from "../../assets/moth/near.webp";
import skyUrl from "../../assets/moth/sky.webp";
import spritesUrl from "../../assets/moth/sprites.webp";
import { picture } from "../art";
import { GROUND_Y, PILLAR_W, W, mulberry, wrap, type PillarView, type Theme, type View } from "../common";

// ─────────── "Glowing moth": a little firefly-moth between crystal spires ───────────

type Box = readonly [x: number, y: number, w: number, h: number];

/** Pieces of sprites.webp; one crystal per palette. */
const CRYSTALS: Box[] = [2, 144, 286, 428].map((x) => [x, 2, 138, 787]);
const MOTH: Box = [570, 2, 161, 127];
const WING: Box = [2, 793, 162, 116];
const GLOWS = ["110,255,220", "190,140,255", "255,190,100", "255,130,180"];

const CK = 64 / 132; // game units per crystal pixel
const CRYSTAL_W = CRYSTALS[0][2] * CK;
const CRYSTAL_H = CRYSTALS[0][3] * CK;
const HANG_H = 490; // longer than any hanging crystal on screen
const HALO = 13; // room around a crystal for its glow

const FAR_LOOP = 600;
const FAR_Y = 292;
const FAR_H = 357;
const NEAR_LOOP = 480;
const NEAR_Y = 386;
const NEAR_H = 223;
const SOIL_LOOP = 400;
const SOIL_Y = GROUND_Y - 6;
const SOIL_H = 101;

/** Outline of one crystal. tipY is the sharp end, baseY the end buried in the scenery. */
function spikePoints(x: number, tipY: number, baseY: number): number[][] {
  const d = baseY > tipY ? 1 : -1;
  return [
    [x + 0.6, baseY],
    [x + 3.4, tipY + d * 66],
    [x + 15, tipY + d * 28],
    [x + 24.4, tipY],
    [x + 28.5, tipY + d * 3.5],
    [x + 47, tipY + d * 23],
    [x + 60.4, tipY + d * 64],
    [x + 63.4, baseY],
  ];
}

export function createMothTheme(): Theme {
  const sky = picture(skyUrl);
  const far = picture(farUrl);
  const near = picture(nearUrl);
  const soil = picture(groundUrl);
  const sprites = picture(spritesUrl);

  const rnd = mulberry(11);
  const stars = Array.from({ length: 12 }, () => ({ x: rnd() * W, y: 6 + rnd() * 240, ph: rnd() * 6.28 }));
  const flies = Array.from({ length: 16 }, () => ({ x: rnd() * (W + 12), y: 200 + rnd() * (GROUND_Y - 230), ph: rnd() * 6.28, sp: 0.1 + rnd() * 0.25 }));

  const paintCrystal = (c: CanvasRenderingContext2D, img: HTMLImageElement, pal: number, down: boolean, px: number) => {
    if (down) {
      c.translate(0, HANG_H + HALO);
      c.scale(1, -1);
    } else c.translate(0, HALO);
    const crystal = () => {
      c.drawImage(img, ...CRYSTALS[pal], HALO, 0, CRYSTAL_W, CRYSTAL_H);
      if (!down) return;
      // a tall screen shows more than the picture has: its thick end goes on as a mirror image
      const [x, y, w, h] = CRYSTALS[pal];
      const more = HANG_H - CRYSTAL_H;
      c.save();
      c.translate(0, CRYSTAL_H * 2 - 0.4);
      c.scale(1, -1);
      c.drawImage(img, x, y + h - more / CK, w, more / CK, HALO, CRYSTAL_H - more, CRYSTAL_W, more);
      c.restore();
    };
    c.shadowColor = `rgba(${GLOWS[pal]},0.75)`;
    c.shadowBlur = HALO * px; // in screen pixels: a blur ignores the scale of the drawing
    crystal();
    c.shadowColor = "transparent";
    if (down) crystal(); // clean of the glow the two parts threw on each other
  };

  return {
    id: "moth",
    label: "غابة الكريستال",
    blurb: "فراشة منوّرة وكريستال بيلمع",
    title: ["غابة", "الكريستال"],
    subtitle: "فراشة منوّرة في ليل بنفسجي",
    overTitle: "انطفى النور!",
    trail: "255,226,120",
    zenith: "5,9,34",
    death: ["255,240,200", "255,160,210", "255,210,110", "190,160,255"],
    additive: true,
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
      const { c, art } = v;
      const skyImg = sky();
      if (skyImg) art.stamp(c, "sky", -10, -10, W + 20, 567, (g) => g.drawImage(skyImg, 0, 0, W + 20, 567));
      else {
        c.fillStyle = "#3a1a55";
        c.fillRect(-10, -10, W + 20, GROUND_Y + 20);
      }
      c.globalCompositeOperation = "lighter";
      for (const s of stars) art.glow(c, "255,240,225", s.x, s.y, 5.5, 0.4 + 0.5 * Math.sin(v.t * 0.04 + s.ph));
      c.globalCompositeOperation = "source-over";

      const farImg = far();
      if (farImg) art.strip(c, "far", v.bg * 0.1, FAR_Y, FAR_LOOP, GROUND_Y + 2 - FAR_Y, (g) => g.drawImage(farImg, 0, 0, FAR_LOOP, FAR_H));
      const nearImg = near();
      if (nearImg) art.strip(c, "near", v.bg * 0.34, NEAR_Y, NEAR_LOOP, GROUND_Y + 2 - NEAR_Y, (g) => g.drawImage(nearImg, 0, 0, NEAR_LOOP, NEAR_H));

      c.globalCompositeOperation = "lighter";
      for (const f of flies) {
        const fx = wrap(f.x - (v.t * f.sp + v.bg * 0.08), W + 12) - 6;
        art.glow(c, "255,236,140", fx, f.y + Math.sin(v.t * 0.02 + f.ph) * 7, 8, 0.6 + 0.4 * Math.sin(v.t * 0.05 + f.ph));
      }
      c.globalCompositeOperation = "source-over";
    },

    pillar(v: View, p: PillarView) {
      const { c, art } = v;
      const img = sprites();
      if (!img) return;
      const pal = p.pal % CRYSTALS.length;
      const w = CRYSTAL_W + HALO * 2;
      const x = p.x - 1.5 - HALO;
      const low = p.gapY + p.gap / 2;
      const high = p.gapY - p.gap / 2;
      art.stamp(c, `up|${pal}`, x, low - 1.9 - HALO, w, CRYSTAL_H + HALO, (g) => paintCrystal(g, img, pal, false, art.px));
      art.stamp(c, `down|${pal}`, x, high + 1.9 - HANG_H, w, HANG_H + HALO, (g) => paintCrystal(g, img, pal, true, art.px));
      // light gathers in the points
      const pulse = 0.75 + 0.25 * Math.sin(v.t * 0.06 + p.id);
      const tx = p.x + PILLAR_W * 0.39;
      c.globalCompositeOperation = "lighter";
      art.glow(c, GLOWS[pal], tx, low + 4, 34, 0.7 * pulse);
      art.glow(c, GLOWS[pal], tx, high - 4, 34, 0.7 * pulse);
      c.globalCompositeOperation = "source-over";
    },

    ground(v: View) {
      const { c, art } = v;
      const img = soil();
      if (img) art.strip(c, "soil", v.bg, SOIL_Y, SOIL_LOOP, SOIL_H, (g) => g.drawImage(img, 0, 0, SOIL_LOOP, SOIL_H));
      else {
        c.fillStyle = "#1d0f45";
        c.fillRect(-10, GROUND_Y, W + 20, SOIL_H);
      }
      // dew on the moss catches the moonlight
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < 7; i++) {
        const x = wrap(i * 62 + 20 - v.bg, 434) - 20;
        art.glow(c, "150,255,225", x, GROUND_Y + 4 + (i % 3) * 3, 9, 0.35 + 0.35 * Math.sin(v.t * 0.05 + i * 2));
      }
      c.globalCompositeOperation = "source-over";
    },

    character(v: View, x: number, y: number, rot: number, phase: number, dead: boolean) {
      const { c, art } = v;
      const img = sprites();
      if (!img) return;
      const f = Math.sin(phase * 0.3);
      const wing = (ang: number, k: number, far: boolean) => {
        c.save();
        c.translate(1, -7);
        c.rotate(ang);
        c.scale(k, k);
        const w = 42;
        const h = (w * WING[3]) / WING[2];
        art.stamp(c, far ? "wing-far" : "wing", -w * 0.96, -h * 0.24, w, h, (g) => {
          g.drawImage(img, ...WING, 0, 0, w, h);
          if (!far) return;
          g.globalCompositeOperation = "source-atop"; // the far wing is in the shade
          g.fillStyle = "rgba(62,28,120,0.5)";
          g.fillRect(0, 0, w, h);
        });
        c.restore();
      };
      c.save();
      c.translate(x, y);
      c.rotate(dead ? rot * 0.8 : rot);
      c.globalCompositeOperation = "lighter";
      art.glow(c, "255,216,110", -12, 4, dead ? 24 : 44 + 5 * Math.sin(v.t * 0.12), dead ? 0.35 : 0.85);
      c.globalCompositeOperation = "source-over";
      wing(0.75 + f * 0.55, 0.92, true);
      art.stamp(c, "moth", -24, -21, 46, 36.3, (g) => g.drawImage(img, ...MOTH, 0, 0, 46, 36.3));
      c.globalCompositeOperation = "lighter";
      if (!dead) art.glow(c, "255,214,110", -14, 5, 13, 0.55 + 0.25 * Math.sin(v.t * 0.12));
      c.globalCompositeOperation = "source-over";
      wing(0.5 + f * 0.65, 1, false);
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
