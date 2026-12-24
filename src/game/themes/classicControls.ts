import { drawText, type TextStyle } from "../art";
import type { Controls, IconName, ThemeUI, View } from "../common";
import { digitSize, paintDigits, pixels, sprite } from "../pixel";
import { BIRD, BIRD_H, BIRD_W, INK, P } from "./classicBird";

// Buttons and panels of the classic style: white and sand-coloured boxes with a dark outline and stepped corners.

type Ctx = CanvasRenderingContext2D;

const D = P / 2; // icons and small print are made of finer dots
const { cell, blob } = pixels(P, INK);

const WHITE = "#fafafa";
const SAND = "#ded895";
const LABEL = "#e8622c";
const GREEN = "#1fa84a";

/** A w×h box in cells, with its corners cut in steps. */
function slab(c: Ctx, x: number, y: number, w: number, h: number, col: string) {
  cell(c, x + 2, y, w - 4, h, col);
  cell(c, x + 1, y + 1, w - 2, h - 2, col);
  cell(c, x, y + 2, w, h - 4, col);
}
function plate(c: Ctx, w: number, h: number, hover: boolean) {
  slab(c, 0, 1, w, h, INK);
  slab(c, 0, 0, w, h, INK);
  slab(c, 1, 1, w - 2, h - 2, hover ? "#fff3c4" : WHITE);
  cell(c, 1, Math.round(h * 0.68), w - 2, h - 3 - Math.round(h * 0.68), hover ? "#f6e6a4" : "#e6e2e4");
  cell(c, 2, h - 3, w - 4, 1, hover ? "#f6e6a4" : "#e6e2e4");
}

const ICONS: Record<IconName, string[]> = {
  pause: ["####..####", "####..####", "####..####", "####..####", "####..####", "####..####", "####..####", "####..####", "####..####", "####..####", "####..####", "####..####"],
  play: ["##......", "####....", "######..", "########", "########", "######..", "####....", "##......"].flatMap((r, i) => (i > 1 && i < 6 ? [r, r] : [r])),
  sound: ["....##......", "...###...#..", "..####....#.", "######.#..#.", "######..#..#", "######..#..#", "######..#..#", "######..#..#", "######.#..#.", "..####....#.", "...###...#..", "....##......"],
  mute: ["....##......", "...###......", "..####......", "######.#...#", "######.##.##", "######..###.", "######..###.", "######.##.##", "######.#...#", "..####......", "...###......", "....##......"],
  next: ["##....", "####..", "######", "######", "####..", "##...."].flatMap((r) => [r, r]),
  prev: ["....##", "..####", "######", "######", "..####", "....##"].flatMap((r) => [r, r]),
};

/** Disc, lit edge, shaded edge and picture of the four medals. */
const MEDALS = [
  ["#dca16a", "#f4c89a", "#a8683a", "#b87a48"],
  ["#dfe5e6", "#ffffff", "#9aa6aa", "#b4bfc2"],
  ["#fbd048", "#fff2a0", "#c8902a", "#dca22e"],
  ["#cdb8f6", "#efe4ff", "#8a6ad0", "#a286e0"],
];

function paintMedal(c: Ctx, x: number, y: number, tier: number) {
  if (tier < 0) {
    blob(c, x, y, 11.5, 11.5, "#c4b877");
    blob(c, x, y + 0.5, 10.6, 10.6, "#d1c983");
    return;
  }
  const [face, lit, dark, line] = MEDALS[tier];
  blob(c, x, y, 11.5, 11.5, dark);
  blob(c, x - 0.6, y - 0.6, 10.8, 10.8, lit);
  blob(c, x, y, 9.8, 9.8, face);
  const colors = Object.fromEntries([..."KP"].map((k) => [k, line]).concat([..."LWB"].map((k) => [k, lit])));
  sprite(c, P, BIRD, colors, Math.round(x - BIRD_W / 2), Math.round(y - BIRD_H / 2));
}

const HAND = [
  "....KK......",
  "...KWWK.....",
  "...KWWK.....",
  "...KWWK.....",
  "...KWWKKK...",
  "...KWWKWWKK.",
  ".KKKWWKWWKWK",
  "KWWKWWWWWWWK",
  "KGWWWWWWWWWK",
  ".KGWWWWWWWGK",
  "..KGWWWWWWGK",
  "...KGGGGGGK.",
  "...KKKKKKKK.",
];

/** The big words. */
export const HEADS: NonNullable<ThemeUI["heads"]> = {
  ready: { fill: "#5bd85a", fill2: "#2fa845", rim: WHITE, stroke: INK },
  over: { fill: "#fca048", fill2: "#e86a18", rim: WHITE, stroke: INK },
  pause: { fill: WHITE, fill2: "#dcd2d8", stroke: INK },
};

/** Arrow of a player, 14 dots high. */
const ARROW_W = 14 * D + 10; // with the room before it
const ARROW = Array.from({ length: 14 }, (_, i) => "#".repeat((Math.min(i, 13 - i) + 1) * 2));

/** Text inside a drawing, in units. */
const write = (c: Ctx, v: View, s: string, x: number, y: number, size: number, o: TextStyle) => drawText(c, v.art.face, s, x, y, size, o);

export const classicControls: Controls = {
  button(v, x, y, w, h, label, primary, hover) {
    const cw = Math.round(w / P);
    const ch = Math.round(h / P);
    v.art.stamp(
      v.c,
      `box|${label}|${cw}|${ch}|${hover}`,
      x,
      y,
      cw * P,
      (ch + 1) * P,
      (c) => {
        plate(c, cw, ch, hover);
        const mid = (cw * P) / 2;
        const y = (ch * P) / 2 - 1;
        if (!primary) return write(c, v, label, mid, y, 20, { fill: LABEL, max: w - 20 });
        // the arrow of a player, then the word, together in the middle
        const max = w - 24 - ARROW_W;
        const text = Math.min(max, v.art.width(c, label, 23));
        write(c, v, label, mid - ARROW_W / 2, y, 23, { fill: GREEN, max });
        sprite(c, D, ARROW, { "#": GREEN }, Math.round((mid + text / 2 - ARROW_W / 2 + 10) / D), Math.round(y / D) - 7);
      },
      D,
    );
  },

  icon(v, cx, cy, name, hover) {
    const n = 14; // cells
    v.art.stamp(
      v.c,
      `icon|${name}|${hover}`,
      cx - (n * P) / 2,
      cy - (n * P) / 2,
      n * P,
      (n + 1) * P,
      (c) => {
        plate(c, n, n, hover);
        const rows = ICONS[name];
        const arrow = name === "next" || name === "prev";
        sprite(c, D, rows, { "#": arrow ? LABEL : INK }, Math.round(n - rows[0].length / 2), Math.round(n - rows.length / 2));
      },
      D,
    );
  },

  picker(v, x, y, w, h, label, index, count, hover) {
    const cw = Math.round(w / P);
    const ch = Math.round(h / P);
    v.art.stamp(
      v.c,
      `picker|${hover}`,
      x,
      y,
      cw * P,
      (ch + 1) * P,
      (c) => {
        slab(c, 0, 1, cw, ch, INK);
        slab(c, 0, 0, cw, ch, INK);
        slab(c, 1, 1, cw - 2, ch - 2, hover ? "#f0eab0" : SAND);
        cell(c, 2, 1, cw - 4, 1, "#f1ecb8");
        write(c, v, label, (cw * P) / 2, 16, 17, { fill: INK });
        const left = Math.round((cw - (count * 4 - 2)) / 2);
        for (let i = 0; i < count; i++) cell(c, left + i * 4, ch - 4, 2, 2, i === index ? LABEL : "#b9ae6c");
      },
      D,
    );
  },

  result(v, x, y, w, bottom, r) {
    const { art } = v;
    const cw = Math.round(w / P);
    const top = 34; // cells above the panel, for the title
    const ch = Math.floor(bottom / P) - top - 6;
    const key = `over|${r.title}|${r.score}|${r.best}|${r.newBest}`;
    art.stamp(
      v.c,
      key,
      x,
      y,
      cw * P,
      (top + ch + 1) * P,
      (c) => {
        write(c, v, r.title, (cw * P) / 2, 46, 48, { ...HEADS.over, max: w - 16 });
        c.translate(0, top * P);
        slab(c, 0, 1, cw, ch, INK);
        slab(c, 0, 0, cw, ch, INK);
        slab(c, 1, 1, cw - 2, ch - 2, SAND);
        cell(c, 2, 1, cw - 4, 1, "#f1ecb8");
        cell(c, 2, ch - 2, cw - 4, 1, "#c9bd78");

        const left = 31; // cells: middle of the medal
        const right = 80; // middle of the numbers
        write(c, v, "الميدالية", left * P, 18, 16, { fill: LABEL });
        paintMedal(c, left, 30, r.tier);
        write(c, v, r.next, left * P, 138, 15, { fill: "#8a6a4a", max: 130 });
        const number = (n: number, row: number) => {
          const look = { P, dot: 2, edge: 1, ink: "#000000", color: () => "#ffffff" };
          const { w: nw } = digitSize(n, look);
          c.save();
          c.translate(Math.round(right - nw / 2) * P, row * P);
          paintDigits(c, n, look);
          c.restore();
        };
        write(c, v, "النتيجة", right * P, 18, 16, { fill: LABEL });
        number(r.score, 13);
        write(c, v, "الأحسن", right * P, 93, 16, { fill: LABEL });
        number(r.best, 43);
        if (r.newBest) {
          cell(c, 93, 33, 18, 9, "#f83c20");
          write(c, v, "جديد", 102 * P, 94, 14, { fill: WHITE });
        }
      },
      D,
    );
  },

  tap(v, x, y) {
    const w = 60; // cells
    const h = 20;
    const down = v.t % 40 > 28; // the finger taps
    v.art.stamp(
      v.c,
      `tap|${down}`,
      x - (w * P) / 2,
      y - (h * P) / 2,
      w * P,
      h * P,
      (c) => {
        for (const side of [0, 1]) {
          const at = side ? 40 : 1;
          cell(c, at, 4, 19, 11, INK);
          cell(c, at + 1, 5, 17, 9, "#f83c20");
          // points at the finger
          for (let i = 0; i < 4; i++) {
            cell(c, side ? at - 1 - i : at + 19 + i, 6 + i, 1, 7 - i * 2, INK);
            if (i < 3) cell(c, side ? at - i : at + 18 + i, 7 + i, 1, 5 - i * 2, "#f83c20");
          }
          write(c, v, "دوس", (at + 9.5) * P, 9 * P + 1, 14, { fill: WHITE });
        }
        sprite(c, P, HAND, { K: INK, W: WHITE, G: "#d5e4cb" }, 24, down ? 4 : 6);
      },
      D,
    );
  },

  help(v, y, lines) {
    lines.forEach((s, i) => v.art.text(v.c, s, 180, y + i * 17, i ? 11.5 : 13, { fill: "#8a6a4a", max: 330 }));
  },
};
