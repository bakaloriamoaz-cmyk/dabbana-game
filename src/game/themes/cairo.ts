import farUrl from "../../assets/cairo/far.webp";
import nearUrl from "../../assets/cairo/near.webp";
import skyUrl from "../../assets/cairo/sky.webp";
import spritesUrl from "../../assets/cairo/sprites.webp";
import { picture } from "../art";
import { GROUND_H, GROUND_Y, PILLAR_W, W, hash, mulberry, rr, wrap, type PillarView, type Theme, type View } from "../common";

// ─────────── "Ramadan sunset": a sparrow in a festive scarf, over a Cairo street ───────────

type Box = readonly [x: number, y: number, w: number, h: number];

/** Pieces of sprites.webp. The houses and lanterns come in one version per palette. */
const HOUSES: Box[] = [2, 157, 312, 467].map((x) => [x, 2, 151, 794]);
const LANTERNS: Box[] = [
  [622, 2, 179, 232],
  [2, 800, 179, 232],
  [185, 800, 179, 232],
  [368, 800, 179, 232],
];
const BUS: Box = [551, 800, 258, 167];
const TUKTUK: Box = [494, 1036, 162, 113];
/** The sparrow with its wings up, level and down. */
const SPARROW: Box[] = [2, 166, 330].map((x) => [x, 1036, 160, 126]);
const ROPE: Box = [660, 1036, 47, 85];
/** Colour of the light each lantern throws. */
const LIGHTS = ["255,170,80", "255,150,120", "255,196,110", "255,140,170"];

// A house is its roof, then floors in an order of its own. The joints between floors are plain
// wall in the picture, so any floor fits under any other.
const HK = 0.455; // game units per picture pixel
const ROOF = 70;
const FLOORS = [
  [70, 73],
  [143, 74],
  [217, 75],
  [292, 74],
  [366, 75],
  [441, 64],
  [505, 80],
  [585, 67],
] as const;
const HOUSE_W = HOUSES[0][2] * HK;
const HOUSE_H = 350;
const HOUSE_LOOKS = 6;

const BK = 0.345; // for the sparrow
const LK = 64 / 174;
const LANTERN_W = LANTERNS[0][2] * LK;
const LANTERN_H = 84; // from the neck to the tip
const ROPE_W = ROPE[2] * LK;
const ROPE_H = ROPE[3] * LK;

const FAR_LOOP = 600;
const FAR_Y = 256;
const FAR_H = 337;
const NEAR_LOOP = 520;
const NEAR_Y = 378;
const NEAR_H = 230;
const ROAD_LOOP = 396;
const ROAD_H = GROUND_H + 12;

/** Roof with a water tank and a dish, a cornice, then the wall. */
function housePoints(x: number, tipY: number, baseY: number): number[][] {
  return [
    [3.1, baseY - tipY],
    [3.1, 27],
    [-0.4, 20],
    [-0.4, 17.3],
    [10.3, 17.3],
    [10.3, 2],
    [12.5, 0],
    [26, 0],
    [33.8, 3],
    [33.8, 17.3],
    [40, 17.3],
    [38.2, 7],
    [41, 4.2],
    [48, 7],
    [53, 8],
    [53, 17.3],
    [64.6, 17.3],
    [64.6, 20],
    [61, 27],
    [61, baseY - tipY],
  ].map(([px, py]) => [x + px, tipY + py]);
}

/** Half widths of the lantern, measured upwards from its tip. */
const LANTERN_SIDE = [
  [0, 1],
  [6, 3],
  [12, 6],
  [15, 10.5],
  [18, 16],
  [21.5, 23.2],
  [25, 27],
  [29, 28.6],
  [41, 32],
  [47, 30.5],
  [51, 29.7],
  [55, 28],
  [66, 16.2],
  [69, 13.2],
  [76, 14],
  [80, 9.5],
  [84, 8.6],
] as const;
function lanternPoints(x: number, tipY: number, topY: number): number[][] {
  const cx = x + PILLAR_W / 2;
  const right = LANTERN_SIDE.map(([up, half]) => [cx + half, tipY - up]);
  const left = LANTERN_SIDE.map(([up, half]) => [cx - half, tipY - up]).reverse();
  return [...right, [cx + 8.6, topY], [cx - 8.6, topY], ...left];
}

export function createCairoTheme(): Theme {
  const sky = picture(skyUrl);
  const far = picture(farUrl);
  const near = picture(nearUrl);
  const sprites = picture(spritesUrl);

  const rnd = mulberry(11);
  const stars = Array.from({ length: 9 }, () => ({ x: rnd() * W, y: 8 + rnd() * 130, ph: rnd() * 6.28 }));
  const motes = Array.from({ length: 14 }, () => ({ x: rnd() * (W + 12), y: 180 + rnd() * (GROUND_Y - 220), ph: rnd() * 6.28, sp: 0.08 + rnd() * 0.2 }));
  const birds = Array.from({ length: 5 }, (_, i) => ({ x: rnd() * (W + 60), y: 130 + rnd() * 110, ph: rnd() * 6, sp: 0.25 + rnd() * 0.25, k: 0.55 + (i % 3) * 0.22 }));

  const paintRoad = (c: CanvasRenderingContext2D) => {
    const r = mulberry(31);
    // pavement slabs, lit by the low sun
    const p = c.createLinearGradient(0, 0, 0, 13);
    p.addColorStop(0, "#f0d3b4");
    p.addColorStop(1, "#b48f8c");
    c.fillStyle = p;
    c.fillRect(0, 0, ROAD_LOOP, 13);
    for (let i = 0; i < 12; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? "255,240,215" : "90,50,70"},${0.05 + r() * 0.13})`;
      c.fillRect(i * 33, 1, 33, 12);
      c.fillStyle = "rgba(80,45,60,0.45)";
      c.fillRect(i * 33, 1.5, 1.1, 11.5);
    }
    c.fillStyle = "rgba(80,45,60,0.28)";
    c.fillRect(0, 6.6, ROAD_LOOP, 0.8);
    c.fillStyle = "rgba(255,248,225,0.9)";
    c.fillRect(0, 0, ROAD_LOOP, 1.4);
    // painted kerb with a top edge and a shadow
    for (let i = 0; i < 22; i++) {
      c.fillStyle = i % 2 ? "#f0b92c" : "#2a2631";
      c.fillRect(i * 18, 13, 18, 7);
      c.fillStyle = i % 2 ? "rgba(255,246,190,0.75)" : "rgba(255,220,200,0.28)";
      c.fillRect(i * 18, 13, 18, 1.4);
    }
    // asphalt
    const a = c.createLinearGradient(0, 20, 0, ROAD_H);
    a.addColorStop(0, "#5a4c5c");
    a.addColorStop(0.35, "#413a4a");
    a.addColorStop(1, "#211d2b");
    c.fillStyle = a;
    c.fillRect(0, 20, ROAD_LOOP, ROAD_H - 20);
    const k = c.createLinearGradient(0, 20, 0, 27);
    k.addColorStop(0, "rgba(12,6,20,0.6)");
    k.addColorStop(1, "rgba(12,6,20,0)");
    c.fillStyle = k;
    c.fillRect(0, 20, ROAD_LOOP, 7);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = r() < 0.5 ? `rgba(255,220,205,${0.03 + r() * 0.1})` : `rgba(10,5,18,${0.08 + r() * 0.2})`;
      c.fillRect(r() * ROAD_LOOP, 21 + r() * (ROAD_H - 21), 0.7 + r() * 1.5, 0.6 + r() * 0.7);
    }
    // old repairs and a few cracks (kept away from the seam)
    for (let i = 0; i < 5; i++) {
      rr(c, 20 + i * 74 + r() * 20, 30 + r() * 40, 18 + r() * 26, 4 + r() * 6, 1.6);
      c.fillStyle = "rgba(18,12,26,0.35)";
      c.fill();
    }
    c.strokeStyle = "rgba(14,8,20,0.6)";
    c.lineWidth = 0.9;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    for (let i = 0; i < 7; i++) {
      let x = 14 + i * 50 + r() * 12;
      let y = 26 + r() * 44;
      c.moveTo(x, y);
      for (let n = 0; n < 4; n++) c.lineTo((x += 3 + r() * 6), (y += (r() - 0.4) * 7));
    }
    c.stroke();
    // lane markings, worn at the ends
    for (let i = 0; i < 9; i++) {
      const g = c.createLinearGradient(i * 44 + 8, 0, i * 44 + 34, 0);
      g.addColorStop(0, "rgba(255,240,205,0.35)");
      g.addColorStop(0.25, "rgba(255,240,205,0.9)");
      g.addColorStop(1, "rgba(255,240,205,0.6)");
      c.fillStyle = g;
      c.fillRect(i * 44 + 8, 51, 26, 3);
    }
    // manhole
    c.fillStyle = "#1a1622";
    c.beginPath();
    c.ellipse(232, 68, 15, 4.6, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#7d6c78";
    c.lineWidth = 1.1;
    c.stroke();
    c.beginPath();
    for (let i = -2; i <= 2; i++) {
      c.moveTo(232 + i * 5 - 2, 65.4);
      c.lineTo(232 + i * 5 + 2, 70.6);
    }
    c.stroke();
  };

  const paintHouse = (c: CanvasRenderingContext2D, img: HTMLImageElement, pal: number, look: number) => {
    const [sx, sy, sw] = HOUSES[pal];
    const row = (from: number, h: number, y: number) => c.drawImage(img, sx, sy + from, sw, h, 0, y, HOUSE_W, h * HK + 0.3);
    row(0, ROOF, 0);
    let y = ROOF * HK;
    for (let i = 0; y < HOUSE_H; i++) {
      // step through the floors, so neighbours on one house are always different
      const [from, h] = FLOORS[(hash(look * 7 + 3) + i * (look % 2 ? 3 : 5)) % FLOORS.length];
      row(from, h, y);
      y += h * HK;
    }
    // evening light: warm at the top, dusk at street level, a soft shade on the left
    c.globalCompositeOperation = "source-atop";
    const g = c.createLinearGradient(0, 0, 0, HOUSE_H);
    g.addColorStop(0, "rgba(255,170,110,0.12)");
    g.addColorStop(0.45, "rgba(80,30,90,0.05)");
    g.addColorStop(1, "rgba(50,16,72,0.42)");
    c.fillStyle = g;
    c.fillRect(0, 0, HOUSE_W, HOUSE_H);
    const s = c.createLinearGradient(0, 0, HOUSE_W, 0);
    s.addColorStop(0, "rgba(50,16,72,0.34)");
    s.addColorStop(0.3, "rgba(50,16,72,0)");
    s.addColorStop(0.86, "rgba(255,190,120,0)");
    s.addColorStop(1, "rgba(255,200,130,0.4)");
    c.fillStyle = s;
    c.fillRect(0, ROOF * HK, HOUSE_W, HOUSE_H);
  };

  /** See-through wing with veins, its joint at the right end. */
  return {
    id: "cairo",
    label: "مغرب رمضان",
    blurb: "فوانيس وعمارات وأهرامات وقت الغروب",
    title: ["مغرب", "رمضان"],
    subtitle: "عصفورة طايرة بين الفوانيس",
    overTitle: "وقعت العصفورة!",
    trail: "255,245,225",
    zenith: "15,25,56",
    death: ["255,240,200", "255,120,100", "255,210,110", "200,220,255"],
    additive: true,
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
      const { c, art } = v;
      const skyImg = sky();
      if (skyImg) art.stamp(c, "sky", -10, -10, W + 20, 567, (g) => g.drawImage(skyImg, 0, 0, W + 20, 567));
      else {
        c.fillStyle = "#b9627f";
        c.fillRect(-10, -10, W + 20, GROUND_Y + 20);
      }
      c.globalCompositeOperation = "lighter";
      for (const s of stars) art.glow(c, "255,246,220", s.x, s.y, 5, 0.35 + 0.45 * Math.sin(v.t * 0.04 + s.ph));
      c.globalCompositeOperation = "source-over";

      c.strokeStyle = "rgba(58,25,70,0.8)";
      c.lineWidth = 1.5;
      c.lineCap = "round";
      c.beginPath();
      for (const b of birds) {
        const bx = wrap(b.x - v.bg * 0.12 - v.t * b.sp, W + 60) - 30;
        const by = b.y + Math.sin(v.t * 0.015 + b.ph) * 6;
        const fl = Math.sin(v.t * 0.12 + b.ph) * 3.5 * b.k;
        const w = 9 * b.k;
        c.moveTo(bx - w, by - fl * 0.4);
        c.quadraticCurveTo(bx - w / 2, by - 4 * b.k - fl, bx, by);
        c.quadraticCurveTo(bx + w / 2, by - 4 * b.k - fl, bx + w, by - fl * 0.4);
      }
      c.stroke();

      const farImg = far();
      if (farImg)
        art.strip(c, "far", v.bg * 0.09 + 40, FAR_Y, FAR_LOOP, GROUND_Y + 2 - FAR_Y, (g) => {
          g.drawImage(farImg, 0, 0, FAR_LOOP, FAR_H);
          // dusk haze gathers at the foot of the old town
          g.globalCompositeOperation = "source-atop";
          const h = g.createLinearGradient(0, 40, 0, 250);
          h.addColorStop(0, "rgba(255,150,110,0)");
          h.addColorStop(1, "rgba(255,142,118,0.5)");
          g.fillStyle = h;
          g.fillRect(0, 0, FAR_LOOP, FAR_H);
        });
      const nearImg = near();
      if (nearImg) art.strip(c, "near", v.bg * 0.3, NEAR_Y, NEAR_LOOP, GROUND_Y + 2 - NEAR_Y, (g) => g.drawImage(nearImg, 0, 0, NEAR_LOOP, NEAR_H));

      c.globalCompositeOperation = "lighter";
      for (const f of motes) {
        const mx = wrap(f.x - (v.t * f.sp + v.bg * 0.08), W + 12) - 6;
        art.glow(c, "255,226,150", mx, f.y + Math.sin(v.t * 0.02 + f.ph) * 7, 6.5, 0.5 + 0.35 * Math.sin(v.t * 0.05 + f.ph));
      }
      c.globalCompositeOperation = "source-over";
    },

    pillar(v: View, p: PillarView) {
      const { c, art } = v;
      const img = sprites();
      if (!img) return;
      const pal = p.pal % HOUSES.length;
      const look = p.id % HOUSE_LOOKS;
      art.stamp(c, `house|${pal}|${look}`, p.x - 2.4, p.gapY + p.gap / 2 - 2.6, HOUSE_W, HOUSE_H, (g) => paintHouse(g, img, pal, look));

      const tip = p.gapY - p.gap / 2;
      const cx = p.x + PILLAR_W / 2;
      const neck = tip - LANTERN_H;
      for (let y = neck + 1; y > v.top - 8; y -= ROPE_H) {
        art.stamp(c, "rope", cx - ROPE_W / 2, y - ROPE_H, ROPE_W, ROPE_H + 0.5, (g) => g.drawImage(img, ...ROPE, 0, 0, ROPE_W, ROPE_H + 0.5));
      }
      const pulse = 0.8 + 0.2 * Math.sin(v.t * 0.07 + p.id);
      c.globalCompositeOperation = "lighter";
      art.glow(c, LIGHTS[pal], cx, tip - 40, 78, 0.55 * pulse);
      c.globalCompositeOperation = "source-over";
      art.stamp(c, `lantern|${pal}`, cx - 32.9, neck, LANTERN_W, LANTERN_H + 1, (g) => g.drawImage(img, ...LANTERNS[pal], 0, 0, LANTERN_W, LANTERNS[pal][3] * LK));
      c.globalCompositeOperation = "lighter";
      art.glow(c, "255,206,120", cx, tip - 36, 30, 0.5 * pulse);
      c.globalCompositeOperation = "source-over";
    },

    ground(v: View) {
      const { c, art } = v;
      art.strip(c, "road", v.bg, GROUND_Y, ROAD_LOOP, ROAD_H, paintRoad);
      const img = sprites();
      if (!img) return;
      const drive = (key: string, box: Box, x: number, base: number, w: number, lamp: number) => {
        if (x > W + 30 || x + w < -30) return;
        const h = (w * box[3]) / box[2];
        art.stamp(c, key, x - 6, base - h - 1, w + 12, h + 7, (g) => {
          g.fillStyle = "rgba(10,4,16,0.42)";
          g.beginPath();
          g.ellipse(6 + w / 2, h, w * 0.52, 3.6, 0, 0, Math.PI * 2);
          g.fill();
          g.drawImage(img, ...box, 6, 1, w, h);
        });
        c.globalCompositeOperation = "lighter";
        art.glow(c, "255,220,130", x + lamp * w, base - h * 0.3, 17, 0.75);
        c.globalCompositeOperation = "source-over";
      };
      drive("bus", BUS, wrap(520 - v.bg * 1.55, 780) - 110, GROUND_Y + 48, 86, 0.05);
      drive("tuktuk", TUKTUK, wrap(140 - v.bg * 0.7, 640) - 80, GROUND_Y + 82, 54, 0.95);
    },

    character(v: View, x: number, y: number, rot: number, phase: number, dead: boolean) {
      const { c, art } = v;
      const img = sprites();
      if (!img) return;
      const beat = dead ? 2 : [0, 1, 2, 1][Math.floor(phase / 2.6) % 4];
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.globalCompositeOperation = "lighter";
      art.glow(c, "255,200,120", 0, 0, 34, 0.55); // lantern light around her, so she stands out from the dusk
      c.globalCompositeOperation = "source-over";
      const [w, h] = [SPARROW[0][2] * BK, SPARROW[0][3] * BK];
      art.stamp(c, `sparrow|${beat}`, -w * 0.62, -h * 0.6, w, h, (g) => g.drawImage(img, ...SPARROW[beat], 0, 0, w, h));
      c.restore();
    },

    hit(p: PillarView) {
      return {
        bottom: housePoints(p.x, p.gapY + p.gap / 2, GROUND_Y + 4),
        top: lanternPoints(p.x, p.gapY - p.gap / 2, -6),
      };
    },
  };
}

