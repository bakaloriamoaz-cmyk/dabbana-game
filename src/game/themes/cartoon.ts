import backgroundUrl from "../../assets/cartoon/background.webp";
import buildingsUrl from "../../assets/cartoon/buildings.webp";
import pillarsUrl from "../../assets/cartoon/pillars.webp";
import spritesUrl from "../../assets/cartoon/sprites.webp";
import { drawText, picture } from "../art";
import { GROUND_H, GROUND_Y, W, mulberry, poly, rr, wrap, type PillarView, type Theme, type View } from "../common";
import { FACES } from "../fonts";

// ─────────── "Cartoon street": ink-outlined Cairo street full of neighbours ───────────
// Layers, back to front: city and pyramids, buildings with their people, rusty pipes, then the
// garbage, animals and neighbours in the street.

type Box = readonly [x: number, y: number, w: number, h: number];

/** Pieces of sprites.webp, each with its scale (game units per picture pixel). */
const S = {
  lamp: { at: [2, 2, 95, 687], k: 0.31 },
  kiosk: { at: [101, 2, 411, 430], k: 0.477 },
  cart: { at: [516, 2, 416, 400], k: 0.477 },
  woman: { at: [936, 2, 160, 360], k: 0.455 },
  bike: { at: [2, 693, 366, 405], k: 0.477 },
  tuktuk: { at: [372, 693, 342, 330], k: 0.477 },
  players: { at: [718, 693, 418, 268], k: 0.477 },
  old: { at: [1140, 693, 138, 295], k: 0.42 },
  heap: { at: [2, 1102, 460, 196], k: 0.4 },
  tea: { at: [466, 1102, 148, 225], k: 0.444 },
  kid: { at: [618, 1102, 150, 222], k: 0.41 },
  dog: { at: [772, 1102, 165, 170], k: 0.39 },
  chicken: { at: [116, 1331, 143, 140], k: 0.386 },
  cat: { at: [263, 1331, 144, 135], k: 0.37 },
  manhole: { at: [411, 1331, 158, 42], k: 0.4 },
  ball: { at: [573, 1331, 38, 38], k: 0.4 },
} as const satisfies Record<string, { at: Box; k: number }>;
type SpriteName = keyof typeof S;

const FLY: Box = [941, 1102, 157, 131];
const FLY_DEAD: Box = [1102, 1102, 157, 131];
const WING: Box = [2, 1331, 110, 70];
const FLY_K = 0.29;

/** Pieces of buildings.webp. */
const BUILDINGS = {
  lady: [2, 2, 405, 830],
  koshary: [411, 2, 359, 819],
  coffee: [774, 2, 362, 818],
  bakery: [1140, 2, 404, 817],
} as const satisfies Record<string, Box>;
const BUILDING_K = 0.56;

// Pillars: the alley's own old pipes. The paint peels, rust eats through, leaks are tied up with rubber
// and wire, and the neighbours have hung everything they own on them.
/** Pieces of pillars.webp. The tube comes in four paints: turquoise, pink, pistachio and washing blue. */
const PIPE_W = 65.5;
const PK = 0.39; // game units per picture pixel
const TUBE_X = 9.5;
const PIECE_W = 176 * PK;
const CAPS: Box[] = [2, 182, 362, 542].map((x) => [x, 199, 176, 134]);
const CAP_H = 124 * PK; // from the bolts to the first clamp
const RING: Box = [362, 900, 176, 28];
const JOINT = 10 * PK; // a clamp starts this far above the joint it covers
/** Lengths of tube with a clamp on top; `step` is how far down the next clamp sits. */
const tube = (corners: number[][], h: number, step: number) => ({ at: corners.map(([x, y]): Box => [x, y, 176, h]), step: step * PK });
const TUBES = [
  tube([[362, 464], [542, 464], [2, 575], [182, 575]], 105, 86), // a leak tied up with rubber and wire
  tube([[362, 792], [542, 792], [2, 900], [182, 900]], 91, 71.7), // paint
  tube([[542, 575], [182, 684], [542, 684], [182, 792]], 104, 84.6), // a sheet of tin over a hole
  tube([[362, 575], [2, 684], [362, 684], [2, 792]], 104, 84), // rust
  tube([[318, 337], [498, 337], [2, 464], [182, 464]], 107, 87), // eaten through
];
const ROUNDS = 3;
const SHAFT_H = ROUNDS * TUBES.reduce((sum, t) => sum + t.step, 0); // longer than any pipe on screen

/** What hangs on the pipes. `x` is counted from the edge of the rim. */
const THINGS = {
  envy: { at: [2, 2, 128, 193], x: 8 }, // slipper, blue bead, garlic and peppers against the evil eye
  tap: { at: [134, 2, 123, 190], x: -9 },
  horn: { at: [261, 2, 146, 188], x: 4 },
  meter: { at: [411, 2, 141, 186], x: 3.5 },
  can: { at: [556, 2, 90, 173], x: 15 },
  sign: { at: [152, 337, 162, 115], x: 1.2 },
  paper: { at: [2, 337, 146, 123], x: 4.3 },
} as const satisfies Record<string, { at: Box; x: number }>;
const DROP: Box = [542, 900, 12, 27];
const LIGHTS_H = 62;
const WASH_H = 40;
const HUNG = ["envy", "sign", "tap", "wash", "meter", "paper", "horn", "lights", "can"] as const;
type Hung = (typeof HUNG)[number];
const APART = 32; // bare pipe between two things
const heightOf = (name: Hung) => (name === "lights" ? LIGHTS_H : name === "wash" ? WASH_H : THINGS[name].at[3] * PK);

/** Hand-painted tin signs: an old saying, "no parking", "make way", "don't eye me", "go slowly". */
const SIGNS = [["عين الحسود", "فيها عود"], ["ممنوع", "الوقوف"], ["وسّع", "يا عم"], ["ماتبصليش", "بعين رديّة"], ["على مهلك", "يا اسطى"]];
/** Notices: a plumber, a lost slipper, a flat on the seventh floor, lessons, a helper wanted. */
const NOTICES = [["سبّاك صحي", "اسأل عم سيد"], ["ضاع شبشب", "فردة شمال"], ["شقة للإيجار", "الدور السابع"], ["دروس خصوصية", "النجاح مضمون"], ["مطلوب صبي", "للورشة"]];
/** Written on a dab of whitewash on the pipe itself. */
const SCRAWLS = [["يا مسهّل"], ["حودة", "وبس"], ["روّق", "يا برنس"], ["سيد", "بيحب سماح"], ["عدّي", "يا كبير"]];
const BULBS = ["255,74,60", "255,214,64", "84,226,110", "96,176,255"];

const BG_W = 390;
const BG_H = 459;
const BG_START = -45;

// The row of buildings, scrolling at BLOCK_SPEED of the ground.
const BLOCK_SPEED = 0.45;
const BLOCK_LOOP = 1764;
const BLOCK_START = 50; // opens on the shouting neighbour, the tuk-tuk and the pyramids
const BLOCK: { at: number; building?: keyof typeof BUILDINGS; prop?: SpriteName; sway?: boolean; flags?: number; y?: number }[] = [
  { at: 190, flags: 290, y: 176 }, // the ends hide behind the buildings
  { at: 640, flags: 414, y: 150 },
  { at: 1214, flags: 290, y: 164 },
  { at: 0, building: "lady" },
  { at: 246, prop: "tuktuk" },
  { at: 414, prop: "lamp" },
  { at: 446, building: "koshary" },
  { at: 656, prop: "woman", sway: true },
  { at: 738, prop: "cart" },
  { at: 1034, building: "coffee" },
  { at: 942, prop: "players" },
  { at: 1246, prop: "kiosk" },
  { at: 1440, prop: "lamp" },
  { at: 1476, building: "bakery" },
  { at: 1704, prop: "old", sway: true },
];

// Life in the street itself, moving with the ground. `y` is where the feet are.
const STREET_LOOP = 1180;
const ROAD_LOOP = 590;
const ROAD_H = GROUND_H + 11;
const STREET: { at: number; y: number; prop: SpriteName; flip?: boolean; move?: "peck" | "sniff" | "kick" }[] = [
  { at: 70, y: 608, prop: "heap" },
  { at: 14, y: 604, prop: "dog", move: "sniff" },
  { at: 276, y: 624, prop: "manhole" },
  { at: 352, y: 604, prop: "cat" },
  { at: 462, y: 612, prop: "chicken", move: "peck" },
  { at: 556, y: 606, prop: "tea" },
  { at: 700, y: 604, prop: "heap", flip: true },
  { at: 912, y: 612, prop: "kid", move: "kick" },
  { at: 1010, y: 630, prop: "manhole" },
  { at: 1092, y: 606, prop: "chicken", flip: true, move: "peck" },
];

/** Kerb and asphalt for one loop of the road. */
function paintRoad(c: CanvasRenderingContext2D) {
  const r = mulberry(77);
  const ink = "#1a1416";
  // pavement slabs
  const p = c.createLinearGradient(0, 0, 0, 10);
  p.addColorStop(0, "#d9cdc4");
  p.addColorStop(1, "#b3a49f");
  c.fillStyle = p;
  c.fillRect(0, 0, ROAD_LOOP, 10);
  c.fillStyle = "rgba(60,44,46,0.55)";
  for (let x = 0; x < ROAD_LOOP; x += ROAD_LOOP / 16) c.fillRect(x, 1, 1.2, 9);
  // black and white kerb stones
  for (let i = 0; i < 32; i++) {
    const w = ROAD_LOOP / 32;
    c.fillStyle = i % 2 ? "#f3ede2" : "#3b3539";
    c.fillRect(i * w, 9, w, 7);
    c.fillStyle = i % 2 ? "rgba(120,96,90,0.35)" : "rgba(255,255,255,0.16)";
    c.fillRect(i * w, i % 2 ? 13.4 : 9.8, w, i % 2 ? 2.6 : 1.4);
  }
  // asphalt, lighter where the traffic runs
  const a = c.createLinearGradient(0, 16, 0, ROAD_H);
  a.addColorStop(0, "#6c6267");
  a.addColorStop(0.3, "#83777b");
  a.addColorStop(0.6, "#7b6f74");
  a.addColorStop(1, "#5e545a");
  c.fillStyle = a;
  c.fillRect(0, 16, ROAD_LOOP, ROAD_H - 16);
  c.fillStyle = "rgba(26,18,24,0.4)";
  c.fillRect(0, 16, ROAD_LOOP, 3);
  for (let i = 0; i < 1200; i++) {
    c.fillStyle = r() < 0.5 ? `rgba(255,244,232,${0.05 + r() * 0.13})` : `rgba(26,16,22,${0.08 + r() * 0.2})`;
    c.fillRect(r() * ROAD_LOOP, 19 + r() * (ROAD_H - 19), 0.8 + r() * 1.8, 0.6 + r() * 0.9);
  }
  const spot = (x: number, y: number, w: number, h: number) => {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  };
  for (let i = 0; i < 24; i++) {
    const w = 8 + r() * 24;
    spot(w + r() * (ROAD_LOOP - w * 2), 24 + r() * (GROUND_H - 26), w, 1.2 + r() * 2.8);
    c.fillStyle = ["rgba(62,50,56,0.4)", "rgba(170,132,96,0.35)", "rgba(168,156,160,0.35)"][i % 3];
    c.fill();
  }
  // puddles that hold a bit of sky
  for (const [x, y, w] of [
    [92, 34, 30],
    [388, 60, 38],
  ]) {
    spot(x, y, w, w * 0.15);
    const g = c.createLinearGradient(0, y - w * 0.15, 0, y + w * 0.15);
    g.addColorStop(0, "#4f8fb4");
    g.addColorStop(1, "#a9e2fa");
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 1.2;
    c.strokeStyle = ink;
    c.stroke();
    c.fillStyle = "rgba(255,255,255,0.75)";
    spot(x - w * 0.3, y - 0.6, w * 0.3, 0.9);
    c.fill();
    spot(x + w * 0.35, y + 1.4, w * 0.18, 0.7);
    c.fill();
  }
  // cracks
  c.strokeStyle = "#352c31";
  c.lineWidth = 1.2;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  for (let i = 0; i < 9; i++) {
    let x = 12 + i * (ROAD_LOOP / 9) + r() * 20;
    let y = 26 + r() * 40;
    c.moveTo(x, y);
    for (let k = 0; k < 4; k++) c.lineTo((x += 4 + r() * 7), (y += (r() - 0.35) * 9));
  }
  c.stroke();
  for (let i = 0; i < 26; i++) {
    const x = 4 + r() * (ROAD_LOOP - 8);
    const y = 24 + r() * (GROUND_H - 28);
    const s = 0.8 + r() * 1.2;
    spot(x, y, s * 1.4, s);
    c.fillStyle = i % 2 ? "#b8abab" : "#453b40";
    c.fill();
    c.lineWidth = 0.7;
    c.strokeStyle = ink;
    c.stroke();
  }
  c.fillStyle = ink;
  c.fillRect(0, 0, ROAD_LOOP, 1.4);
  c.fillRect(0, 8.6, ROAD_LOOP, 1);
  c.fillRect(0, 15.6, ROAD_LOOP, 1.3);
}

/** Puffy cloud, about 90×34 at scale 1, soft enough to stay behind the inked shapes. */
function paintCloud(c: CanvasRenderingContext2D, x: number, y: number, k: number) {
  const puffs = [
    [0, 18, 13],
    [17, 10, 16],
    [38, 6, 20],
    [60, 12, 15],
    [76, 19, 11],
  ];
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  for (const [dy, color] of [
    [3, "#a9dcf5"],
    [0, "#ffffff"],
  ] as const) {
    c.fillStyle = color;
    c.beginPath();
    for (const [px, py, r] of puffs) {
      c.moveTo(px + r, py + dy);
      c.arc(px, py + dy, r, 0, Math.PI * 2);
    }
    c.rect(0, 16 + dy, 76, 14);
    c.fill();
  }
  c.restore();
}

/** Festive flags on a sagging line, w units long. */
function paintFlags(c: CanvasRenderingContext2D, w: number) {
  const sag = 26;
  const y = (u: number) => 3 + 4 * sag * u * (1 - u);
  c.strokeStyle = "#1a1416";
  c.lineWidth = 1.2;
  c.lineJoin = "round";
  c.beginPath();
  for (let i = 0; i <= 24; i++) c.lineTo((i / 24) * w, y(i / 24));
  c.stroke();
  const n = Math.round(w / 13);
  for (let i = 1; i < n; i++) {
    const x = (i / n) * w;
    const top = y(i / n);
    poly(c, [
      [x - 4.6, top],
      [x + 4.6, top + 0.4],
      [x + 0.4, top + 11],
    ]);
    c.fillStyle = ["#e8453c", "#ffd23a", "#2fa86a", "#ffffff", "#2f7fd1"][i % 5];
    c.fill();
    c.stroke();
  }
}

export function createCartoonTheme(): Theme {
  const background = picture(backgroundUrl);
  const buildings = picture(buildingsUrl);
  const sprites = picture(spritesUrl);
  const pieces = picture(pillarsUrl);
  const birds = Array.from({ length: 7 }, (_, i) => ({ x: (i % 4) * 15 + (i > 3 ? 8 : 0), y: (i > 3 ? 10 : 0) + ((i * 7) % 5), ph: i * 1.3 }));
  let trail: { bg: number; y: number }[] = [];

  /** Draw a sprite standing on `feet`, optionally mirrored, leaning by `rot` around its feet. */
  const stand = (v: View, name: SpriteName, x: number, feet: number, flip = false, rot = 0) => {
    const img = sprites();
    const { at, k }: { at: Box; k: number } = S[name];
    const w = at[2] * k;
    const h = at[3] * k;
    if (!img || x > W + 12 || x + w < -12) return;
    const paint = (g: CanvasRenderingContext2D) => {
      if (flip) {
        g.translate(w, 0);
        g.scale(-1, 1);
      }
      g.drawImage(img, ...at, 0, 0, w, h);
    };
    const key = flip ? `${name}|flip` : name;
    if (!rot) return v.art.stamp(v.c, key, x, feet - h, w, h, paint);
    v.c.save();
    v.c.translate(x + w / 2, feet);
    v.c.rotate(rot);
    v.art.stamp(v.c, key, -w / 2, -h, w, h, paint);
    v.c.restore();
  };

  const shadow = (c: CanvasRenderingContext2D, x: number, y: number, w: number) => {
    c.fillStyle = "rgba(30,22,28,0.34)";
    c.beginPath();
    c.ellipse(x, y, w, w * 0.13, 0, 0, Math.PI * 2);
    c.fill();
  };

  /** The small white flies that circle the garbage. */
  const gnat = (v: View, x: number, y: number, t: number) => {
    const open = Math.round(Math.abs(Math.sin(t * 0.9)) * 2);
    v.art.stamp(v.c, `gnat|${open}`, x - 6, y - 6, 12, 12, (c) => {
      c.translate(6, 6);
      c.fillStyle = "#fff";
      c.strokeStyle = "#0d0a09";
      c.lineWidth = 1.1;
      for (const d of [-1, 1]) {
        c.beginPath();
        c.ellipse(d * 2, -1, 2.1, 1.5 + open * 0.8, d * 0.6, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.fillStyle = "#0d0a09";
      c.fillRect(-0.8, -1.6, 1.6, 3.6);
    });
  };

  /** Something hung on a pipe, with its upper edge at `y`; `n` picks what is written on it. */
  const hang = (v: View, img: HTMLImageElement, name: Hung, n: number, x: number, y: number) => {
    const { c, art, t } = v;
    if (name === "wash") {
      const lines = SCRAWLS[n % SCRAWLS.length];
      const w = PIPE_W - 2 * TUBE_X;
      art.stamp(c, `wash|${n % SCRAWLS.length}`, x + TUBE_X, y, w, WASH_H, (g) => {
        // a few strokes of a wide brush, with runs at the bottom
        const r = mulberry(7 + (n % SCRAWLS.length));
        g.fillStyle = "#f4ecd8";
        for (let row = 0; row < 5; row++) {
          const from = 1.6 + r() * 4;
          rr(g, from, 0.6 + row * 6, w - 1.6 - r() * 4 - from, 7.4, 2.6);
          g.fill();
        }
        for (let i = 0; i < 5; i++) {
          rr(g, 4 + i * 8.2 + r() * 3, 28, 1.7, 5 + r() * 6, 0.8);
          g.fill();
        }
        g.translate(w / 2, 16);
        g.rotate(-0.06);
        lines.forEach((s, i) => drawText(g, FACES.cartoon, s, 0, (i - (lines.length - 1) / 2) * 13.5, lines.length > 1 ? 12.5 : 15, { fill: i ? "#1a1416" : "#b3161c", max: 37 }));
      });
      return;
    }
    if (name === "lights") return lights(v, x, y);
    const { at, x: dx }: { at: Box; x: number } = THINGS[name];
    const w = at[2] * PK;
    const h = at[3] * PK;
    const lines = name === "sign" ? SIGNS[n % SIGNS.length] : name === "paper" ? NOTICES[n % NOTICES.length] : null;
    art.stamp(c, `${name}|${lines ? lines[0] : ""}`, x + dx, y, w, h, (g) => {
      g.drawImage(img, ...at, 0, 0, w, h);
      if (!lines) return;
      if (name === "sign") {
        g.translate(w / 2, h / 2);
        g.rotate(-0.115);
        drawText(g, FACES.cartoon, lines[0], 0, -7.5, 13.5, { fill: "#a8161a", max: 45 });
        drawText(g, FACES.cartoon, lines[1], 0, 8, 13.5, { fill: "#1a1416", max: 45 });
      } else {
        drawText(g, FACES.cartoon, lines[0], w / 2, 14, 12, { fill: "#a8161a", max: 45 });
        drawText(g, FACES.cairo, lines[1], w / 2, 27, 9.5, { fill: "#1f2a6b", max: 45 });
      }
    });
    if (name === "tap") {
      // it has been dripping for years
      const fall = ((t + n * 17) % 46) / 46;
      c.globalAlpha = Math.min(1, (1 - fall) * 3);
      const grow = Math.min(1, fall * 5);
      art.stamp(c, "drop", x + dx + 5.6, y + 44 + Math.max(0, fall - 0.2) ** 2 * 62 - (1 - grow) * 3, DROP[2] * PK, DROP[3] * PK, (g) => g.drawImage(img, ...DROP, 0, 0, DROP[2] * PK, DROP[3] * PK));
      c.globalAlpha = 1;
    }
  };

  /** Strings of coloured bulbs wound around the pipe, left over from the last wedding. */
  const lights = (v: View, x: number, y: number) => {
    const span = PIPE_W - 2 * TUBE_X + 5;
    const phase = Math.floor(v.t / 14) % 2;
    const pad = 8; // room for the light around the bulbs
    v.art.stamp(v.c, `lights|${phase}`, x + TUBE_X - 2.5 - pad, y - pad, span + 2 * pad, LIGHTS_H + 2 * pad, (g) => {
      g.translate(pad, pad);
      const px = (u: number) => 1.5 + u * (span - 3);
      const py = (row: number, u: number) => 2 + row * 19 + 7 * (1 - (u * 2 - 1) ** 2) + 9 * u; // hangs through, and runs down to the right
      g.lineCap = "round";
      for (const [width, color] of [[2.6, "#120d0c"], [1, "#3f7a4a"]] as const) {
        g.lineWidth = width;
        g.strokeStyle = color;
        for (let row = 0; row < 3; row++) {
          g.beginPath();
          for (let u = 0; u <= 1.001; u += 0.1) g.lineTo(px(u), py(row, u));
          g.stroke();
        }
      }
      const oval = (cx: number, cy: number, rx: number, ry: number, fill: string | CanvasGradient) => {
        g.fillStyle = fill;
        g.beginPath();
        g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        g.fill();
      };
      for (let row = 0; row < 3; row++)
        for (let i = 0; i < 4; i++) {
          const u = 0.1 + i * 0.27;
          const rgb = BULBS[(row + i) % BULBS.length];
          const bx = px(u);
          const by = py(row, u) + 4.2;
          const on = (phase + row) % 2 === i % 2;
          if (on) {
            const light = g.createRadialGradient(bx, by, 0, bx, by, 9);
            light.addColorStop(0, `rgba(${rgb},0.6)`);
            light.addColorStop(1, `rgba(${rgb},0)`);
            oval(bx, by, 9, 9, light);
          }
          g.fillStyle = "#120d0c";
          g.fillRect(bx - 1.5, by - 5.2, 3, 3);
          oval(bx, by, 3.1, 3.7, "#120d0c");
          oval(bx, by, 2.2, 2.8, `rgb(${rgb})`);
          if (on) oval(bx - 0.7, by - 0.9, 1, 1.3, "rgba(255,255,255,0.75)");
          else oval(bx, by, 2.2, 2.8, "rgba(20,12,16,0.45)");
        }
    });
  };

  return {
    id: "cartoon",
    label: "زحمة الشارع",
    blurb: "قهوة وفرن وكشك وتوك توك",
    pillarWidth: PIPE_W,
    title: ["زحمة", "الشارع"],
    subtitle: "الشارع بيجمعنا ♥",
    overTitle: "اتفعصت!",
    overTitles: ["اتفعصت!", "لبست في الماسورة!", "الشبشب جابك!", "قوم يا بطل!"],
    strings: {
      play: "يلّا بينا",
      ready: "اتجهّز يا معلّم!",
    },
    trail: "60,54,52",
    zenith: "38,155,228",
    death: ["60,54,52", "255,255,255", "214,60,50", "255,214,90"],
    additive: false,
    ui: {
      t0: "#ffffff",
      t1: "#ffd23a",
      stroke: "#0d0a09",
      glow: "rgba(0,0,0,0)",
      p0: "#2f7f86",
      p1: "#174248",
      border: "#f2b81f",
      band: false,
    },

    background(v: View) {
      const { c, art } = v;
      const sky = GROUND_Y + 4 - BG_H; // the picture starts here; plain sky above it
      c.fillStyle = "#64cffd";
      c.fillRect(-10, -10, W + 20, GROUND_Y + 14);
      const img = background();
      if (img) {
        art.strip(c, "city", v.bg * 0.16 + BG_START, 0, BG_W * 2, GROUND_Y + 4, (g) => {
          const s = g.createLinearGradient(0, 0, 0, sky + 30);
          s.addColorStop(0, "#2fa9ee");
          s.addColorStop(1, "#64cffd");
          g.fillStyle = s;
          g.fillRect(0, 0, BG_W * 2, sky + 30);
          g.drawImage(img, 0, sky, BG_W + 0.5, BG_H);
          g.save();
          g.translate(BG_W * 2, sky); // the second copy is mirrored, so the two ends always meet
          g.scale(-1, 1);
          g.drawImage(img, 0, 0, BG_W, BG_H);
          g.restore();
          // melt the edge of the picture into the painted sky
          const m = g.createLinearGradient(0, sky, 0, sky + 30);
          m.addColorStop(0, "#5dcafb");
          m.addColorStop(1, "rgba(100,207,253,0)");
          g.fillStyle = m;
          g.fillRect(0, sky, BG_W * 2, 30);
          paintCloud(g, 60, 58, 0.9);
          paintCloud(g, 236, 128, 0.6);
          paintCloud(g, 420, 34, 0.7);
          paintCloud(g, 560, 110, 1);
          paintCloud(g, 690, 48, 0.5);
        });
      }

      // a flock of pigeons goes round above the roofs
      const flock = { x: wrap(300 - v.bg * 0.2 - v.t * 0.35, W + 160) - 80, y: 120 + Math.sin(v.t * 0.012) * 26 };
      c.strokeStyle = "#1a1416";
      c.lineWidth = 1.7;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.beginPath();
      for (const b of birds) {
        const x = flock.x + b.x;
        const y = flock.y + b.y;
        const up = Math.sin(v.t * 0.22 + b.ph) * 3;
        c.moveTo(x - 5, y - up);
        c.quadraticCurveTo(x - 2, y - 1.5 - up * 0.4, x, y);
        c.quadraticCurveTo(x + 2, y - 1.5 - up * 0.4, x + 5, y - up);
      }
      c.stroke();

      const scroll = v.bg * BLOCK_SPEED + BLOCK_START;
      const houses = buildings();
      for (const it of BLOCK) {
        const x = wrap(it.at - scroll + 300, BLOCK_LOOP) - 300;
        if (x > W + 12) continue;
        if (it.flags) {
          const w = it.flags;
          if (x + w > -10) art.stamp(c, `flags|${w}`, x, it.y ?? 150, w, 46, (g) => paintFlags(g, w));
        } else if (it.building) {
          const s: Box = BUILDINGS[it.building];
          const w = s[2] * BUILDING_K;
          const h = s[3] * BUILDING_K;
          if (!houses || x + w < -10) continue;
          art.stamp(c, it.building, x, GROUND_Y + 4 - h, w, h, (g) => {
            g.drawImage(houses, ...s, 0, 0, w, h);
            g.globalCompositeOperation = "source-atop";
            // sunshine on the upper floors, and a little air so the pillars stand out in front
            g.fillStyle = "rgba(150,214,246,0.12)";
            g.fillRect(0, 0, w, h);
            const l = g.createLinearGradient(0, 0, w * 0.5, h);
            l.addColorStop(0, "rgba(255,240,190,0.24)");
            l.addColorStop(0.45, "rgba(255,240,190,0)");
            l.addColorStop(1, "rgba(48,30,70,0.2)");
            g.fillStyle = l;
            g.fillRect(0, 0, w, h);
          });
        } else if (it.prop) stand(v, it.prop, x, GROUND_Y + 1, false, it.sway ? Math.sin(v.t * 0.045 + it.at) * 0.018 : 0);
      }
      // the bread delivery rides past in front of the shops
      const bikeX = wrap(760 - v.bg * BLOCK_SPEED - v.t * 0.9, 1100) - 200;
      stand(v, "bike", bikeX, GROUND_Y + 2 + Math.sin(v.t * 0.25) * 0.8, false, Math.sin(v.t * 0.05) * 0.015);
    },

    pillar(v: View, p: PillarView) {
      const { c, art } = v;
      const img = pieces();
      if (!img) return;
      const pal = p.pal % CAPS.length;
      const x = Math.round(p.x * art.px) / art.px; // on a whole screen pixel, so the pieces never shift against each other
      const low = p.gapY + p.gap / 2;
      const high = p.gapY - p.gap / 2;
      const capH = CAPS[0][3] * PK;
      const cap = (key: string, y: number, down: boolean) =>
        art.stamp(c, `${key}|${pal}`, x, y, PIECE_W, capH, (g) => {
          if (down) {
            g.translate(0, capH);
            g.scale(1, -1);
          }
          g.drawImage(img, ...CAPS[pal], 0, 0, PIECE_W, capH);
        });
      /** A few rounds of the five lengths in one picture, first clamp at `y`. The next round would start right below it. */
      const shaft = (from: number, y: number) =>
        art.stamp(c, `shaft|${from}|${pal}`, x, y - JOINT, PIECE_W, SHAFT_H + JOINT, (g) => {
          let at = 0;
          for (let i = 0; i < ROUNDS * TUBES.length; i++) {
            const { at: boxes, step } = TUBES[(from + i) % TUBES.length];
            g.drawImage(img, ...boxes[pal], 0, at, PIECE_W, boxes[pal][3] * PK);
            at += step;
          }
        });
      const from = (p.id * 2 + pal) % TUBES.length;

      shadow(c, x + PIPE_W / 2, GROUND_Y + 3, 34);
      cap("cap", low, false);
      shaft(from, low + CAP_H);
      cap("mouth", high - capH, true);
      shaft(from, high - CAP_H - SHAFT_H);
      art.stamp(c, "ring", x, high - CAP_H - JOINT, PIECE_W, RING[3] * PK, (g) => g.drawImage(img, ...RING, 0, 0, PIECE_W, RING[3] * PK));

      // Steps of 2 through the nine things, so none comes twice on one pipe and the next pipe differs.
      const count = HUNG.length;
      let k = p.id * 5 + pal;
      for (let y = low + 21; y < GROUND_Y - 24; k += 2) {
        // near the ground, look for something short enough
        let tries = 0;
        while (tries < count && y + heightOf(HUNG[k % count]) > GROUND_Y + 2) {
          k++;
          tries++;
        }
        if (tries === count) break;
        hang(v, img, HUNG[k % count], p.id, x, y);
        y += heightOf(HUNG[k % count]) + APART;
      }
      k = p.id * 5 + pal + 7;
      for (let y = high - 22; y > v.top; k += 2) {
        const name = HUNG[k % count];
        y -= heightOf(name);
        hang(v, img, name, p.id + 2, x, y);
        y -= APART;
      }
    },

    ground(v: View) {
      const { c, art } = v;
      art.strip(c, "road", v.bg, GROUND_Y - 1, ROAD_LOOP, ROAD_H, paintRoad);
      for (const it of STREET) {
        const x = wrap(it.at - v.bg + 260, STREET_LOOP) - 260;
        const w = S[it.prop].at[2] * S[it.prop].k;
        if (x > W + 60 || x + w < -60) continue;
        if (it.prop === "heap") {
          shadow(c, x + w / 2, it.y - 5, w * 0.5);
          stand(v, "heap", x, it.y, it.flip);
          for (let i = 0; i < 4; i++) {
            const a = v.t * (0.035 + i * 0.008) + i * 1.9;
            gnat(v, x + w * (0.2 + i * 0.2) + Math.cos(a) * 13, it.y - 84 + (i % 2) * 14 + Math.sin(a * 1.7) * 7, v.t + i * 3);
          }
          continue;
        }
        if (it.prop !== "manhole") shadow(c, x + w / 2, it.y - 2, w * 0.45);
        let rot = 0;
        if (it.move === "peck") rot = (it.flip ? 0.3 : -0.3) * Math.max(0, Math.sin(v.t * 0.07 + it.at)) ** 6;
        else if (it.move === "sniff") rot = Math.sin(v.t * 0.09) * 0.025;
        else if (it.move === "kick") {
          rot = Math.sin(v.t * 0.12) * 0.05;
          const hop = Math.abs(Math.sin(v.t * 0.06));
          shadow(c, x - 14, it.y, 6);
          stand(v, "ball", x - 22, it.y - hop * 34);
        }
        stand(v, it.prop, x, it.y, it.flip, rot);
      }
    },

    character(v: View, x: number, y: number, rot: number, phase: number, dead: boolean) {
      const { c, art } = v;
      // dashed trail: where the fly has been, as in a comic strip
      const last = trail[trail.length - 1];
      if (last && (v.bg < last.bg || v.bg - last.bg > 40)) trail = [];
      if (!last || v.bg - last.bg >= 3) trail.push({ bg: v.bg, y });
      if (trail.length > 26) trail.shift();
      const img = sprites();
      if (!img) return;
      c.save();
      if (!dead) {
        c.strokeStyle = "#0d0a09";
        c.lineWidth = 1.8;
        c.lineCap = "round";
        c.setLineDash([5, 6]);
        c.lineDashOffset = -(v.bg % 11);
        c.beginPath();
        for (const p of trail) c.lineTo(x - 25 - (v.bg - p.bg), p.y + 4);
        c.stroke();
        c.setLineDash([]);
      }
      c.translate(x, y);
      c.rotate(rot);
      const wing = (hx: number, hy: number, angle: number, k: number) => {
        c.save();
        c.translate(hx, hy);
        c.rotate(angle);
        c.scale(k, k);
        const w = WING[2] * FLY_K;
        const h = WING[3] * FLY_K;
        art.stamp(c, "wing", -106 * FLY_K, -47.5 * FLY_K, w, h, (g) => g.drawImage(img, ...WING, 0, 0, w, h));
        c.restore();
      };
      const beat = dead ? -0.5 : Math.sin(phase) * 0.32;
      const w = FLY[2] * FLY_K;
      const h = FLY[3] * FLY_K;
      wing(-3, -8.5, 0.5 + beat, 0.86);
      art.stamp(c, dead ? "fly-dead" : "fly", -w * 0.55, -h * 0.53, w, h, (g) => g.drawImage(img, ...(dead ? FLY_DEAD : FLY), 0, 0, w, h));
      wing(-2.5, -1.5, 0.08 + beat * 1.15, 1);
      c.restore();
    },

    hit(p: PillarView) {
      const side = (tip: number, base: number) => {
        const d = base > tip ? 1 : -1;
        const half = [
          [TUBE_X, 16.8],
          [2.6, 16.4],
          [0.4, 14.6],
          [0.4, 3.8],
          [2.6, 0.6],
        ].map(([i, o]) => [i, tip + d * o]);
        return [[TUBE_X, base], ...half, ...half.map(([i, y]) => [PIPE_W - i, y]).reverse(), [PIPE_W - TUBE_X, base]].map(([i, y]) => [p.x + i, y]);
      };
      return { bottom: side(p.gapY + p.gap / 2, GROUND_Y + 4), top: side(p.gapY - p.gap / 2, -10) };
    },
  };
}
