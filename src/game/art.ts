// Drawings that are painted once and then copied. Copying ready-made pixels is far cheaper than
// drawing shapes, gradients, blurs and text again on every frame, so the scenery can be as
// detailed as we like and still run smoothly on a machine without a graphics card.

import { W } from "./common";
import { FACES, fontFor, spell, type Face } from "./fonts";

type Ctx = CanvasRenderingContext2D;
export type Paint = (c: Ctx) => void;

export interface TextStyle {
  fill?: string;
  /** Second colour: the fill becomes a gradient from `fill` (top) to this. */
  fill2?: string;
  stroke?: string;
  lw?: number;
  glow?: string;
  /** Second outline between the letters and `stroke`. Only for lettering in dots, where `fill2` colours the lower edges. */
  rim?: string;
  /** Longer text is written smaller, to stay within this width. */
  max?: number;
}

interface Item {
  cv: HTMLCanvasElement;
  used: number;
}

/** Above this many ready drawings, the ones not seen for a while are dropped. */
const KEEP = 140;
const STALE = 240; // frames

/** Size to write at, room the letters take, and how far their middle lies above the line they are written on. */
function inkOf(c: Ctx, face: Face, s: string, size: number, max = Infinity) {
  c.save();
  c.font = fontFor(face, s, size);
  c.textBaseline = "middle";
  const m = c.measureText(spell(face, s));
  c.restore();
  const k = Math.min(1, max / m.width);
  const up = (m.actualBoundingBoxAscent ?? size * 0.7) * k;
  const down = (m.actualBoundingBoxDescent ?? size * 0.7) * k;
  return { size: size * k, w: m.width * k, h: up + down, lift: (up - down) / 2 };
}

/** Size of the dots that text of this size is made of: big words match the pictures, small print is finer, and the smallest has none. */
const dotSize = (size: number) => (size >= 40 ? 2.5 : size >= 13.5 ? 1.25 : 0);

/**
 * Writes in square dots: the letters are drawn very small, and every dot they cover for the most part is set.
 * False if this browser (or the test) cannot tell which ones those are.
 */
function drawDots(c: Ctx, face: Face, s: string, x: number, y: number, size: number, o: TextStyle): boolean {
  const P = dotSize(size);
  if (!P) return false;
  const ink = inkOf(c, face, s, size, o.max);
  const w = Math.ceil(ink.w / P) + 6;
  const h = Math.ceil(ink.h / P) + 6;
  const g = makeCanvas(w, h)?.getContext("2d");
  if (!g) return false;
  g.font = fontFor(face, s, ink.size / P);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.direction = "rtl";
  g.fillText(spell(face, s), w / 2, h / 2 + ink.lift / P);
  const data = g.getImageData(0, 0, w, h)?.data;
  if (!data) return false;
  const on = (i: number, j: number) => i >= 0 && j >= 0 && i < w && j < h && data[(j * w + i) * 4 + 3] > 110;
  const X = Math.round(x / P - w / 2);
  const Y = Math.round(y / P - h / 2);
  /** All letters, made fatter by `grow` dots, with the corners cut off. */
  const layer = (grow: number, dy: number, col: string) => {
    c.fillStyle = col;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        if (!on(i, j)) continue;
        for (let a = -grow; a <= grow; a++) {
          const b = Math.min(grow, Math.floor(grow * 1.5) - Math.abs(a));
          c.fillRect((X + i - b) * P, (Y + j + a + dy) * P, (b * 2 + 1) * P, P);
        }
      }
    }
  };
  const rim = o.rim ? 1 : 0;
  if (o.stroke) {
    if (rim) layer(rim + 1, 1, o.stroke);
    layer(rim + 1, 0, o.stroke);
  }
  if (o.rim) layer(rim, 0, o.rim);
  layer(0, 0, o.fill ?? "#fff");
  if (o.fill2) {
    c.fillStyle = o.fill2;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j) && !on(i, j + 1)) c.fillRect((X + i) * P, (Y + j) * P, P, P);
  }
  return true;
}

/** Draws outlined, glowing text. Its middle is on (x, y) in every font, however high or low its letters sit. */
export function drawText(c: Ctx, face: Face, s: string, x: number, y: number, size: number, o: TextStyle = {}) {
  if (face.dots && drawDots(c, face, s, x, y, size, o)) return;
  const ink = inkOf(c, face, s, size, o.max);
  size = ink.size;
  y += ink.lift;
  s = spell(face, s);
  c.save();
  c.font = fontFor(face, s, size);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = face.corners;
  c.miterLimit = 3;
  c.direction = "rtl";
  if (o.stroke) {
    c.lineWidth = o.lw ?? 6;
    c.strokeStyle = o.stroke;
    c.strokeText(s, x, y);
  }
  if (o.glow) {
    c.shadowColor = o.glow;
    c.shadowBlur = 16;
  }
  if (o.fill2) {
    const g = c.createLinearGradient(0, y - size * 0.55, 0, y + size * 0.5);
    g.addColorStop(0, o.fill ?? "#fff");
    g.addColorStop(1, o.fill2);
    c.fillStyle = g;
  } else c.fillStyle = o.fill ?? "#fff";
  c.fillText(s, x, y);
  c.restore();
}

export class Art {
  /** Screen pixels per game unit. */
  px = 1;
  /** Lettering of the current style. */
  face: Face = FACES.bird;
  private items = new Map<string, Item>();
  private frame = 0;

  /** Forget everything (new screen size, new style, or the font has just loaded). */
  reset() {
    for (const { cv } of this.items.values()) cv.width = cv.height = 0; // frees the memory right away
    this.items.clear();
  }
  nextFrame() {
    this.frame++;
  }

  private get(key: string, w: number, h: number, sx: number, sy: number, paint: Paint, texel: number): HTMLCanvasElement | null {
    let it = this.items.get(key);
    if (!it) {
      const cv = makeCanvas(w, h);
      const c = cv?.getContext("2d");
      if (!cv || !c) return null;
      if (texel) {
        // pixel art: paint one dot per cell, then enlarge with hard edges. When a cell is not a whole
        // number of screen pixels, enlarge a bit too far and shrink back, so all cells look equal.
        const small = makeCanvas(Math.ceil(w / sx / texel), Math.ceil(h / sy / texel));
        const s = small?.getContext("2d");
        if (!small || !s) return null;
        s.scale(1 / texel, 1 / texel);
        paint(s);
        const k = Math.ceil(texel * sx - 0.02);
        const even = Math.abs(texel * sx - k) < 0.02;
        const big = even ? null : makeCanvas(small.width * k, small.height * k);
        const b = big?.getContext("2d");
        if (big && b) {
          b.imageSmoothingEnabled = false;
          b.drawImage(small, 0, 0, big.width, big.height);
        }
        c.imageSmoothingEnabled = !!b;
        c.drawImage(big ?? small, 0, 0, small.width * texel * sx, small.height * texel * sy);
        small.width = small.height = 0;
        if (big) big.width = big.height = 0;
      } else {
        c.imageSmoothingQuality = "high";
        c.scale(sx, sy);
        paint(c);
      }
      if (this.items.size >= KEEP) this.sweep();
      it = { cv, used: this.frame };
      this.items.set(key, it);
    }
    it.used = this.frame;
    return it.cv;
  }
  private sweep() {
    for (const [key, { cv, used }] of this.items) {
      if (this.frame - used < STALE) continue;
      cv.width = cv.height = 0;
      this.items.delete(key);
    }
  }

  /**
   * Draw a w×h picture with its corner at (x, y), snapped to whole screen pixels so it stays sharp.
   * `paint` runs once per `key`, and draws in its own 0…w × 0…h space.
   */
  stamp(c: Ctx, key: string, x: number, y: number, w: number, h: number, paint: Paint, texel = 0) {
    const px = this.px;
    const cv = this.get(key, Math.ceil(w * px), Math.ceil(h * px), px, px, paint, texel);
    if (cv) c.drawImage(cv, Math.round(x * px) / px, Math.round(y * px) / px, cv.width / px, cv.height / px);
    else {
      c.save();
      c.translate(x, y);
      paint(c);
      c.restore();
    }
  }

  /** Endless strip: a loop×h picture repeated across the screen, moved left by `offset`. */
  strip(c: Ctx, key: string, offset: number, y: number, loop: number, h: number, paint: Paint, texel = 0) {
    const px = this.px;
    const w = Math.round(loop * px); // whole pixels, so the copies meet exactly
    const cv = this.get(key, w, Math.ceil(h * px), w / loop, px, paint, texel);
    const step = w / px;
    const off = Math.round((((offset % loop) + loop) % loop) * px) / px;
    const top = Math.round(y * px) / px;
    for (let x = off < 10 ? -off - step : -off; x < W + 10; x += step) {
      if (cv) c.drawImage(cv, x, top, step, cv.height / px);
      else {
        c.save();
        c.translate(x, top);
        paint(c);
        c.restore();
      }
    }
  }

  /** Soft round light. `rgb` is "r,g,b"; brightness comes from `alpha`. */
  glow(c: Ctx, rgb: string, x: number, y: number, r: number, alpha: number) {
    // Copying pixels one to one is much cheaper than stretching them, so big lights get their own
    // picture (in 6% size steps, as many of them pulse); small ones share one.
    const px = this.px;
    const exact = r * px > 24;
    const R = exact ? Math.round(1.06 ** Math.round(Math.log(r * px) / Math.log(1.06))) : 24;
    const half = exact ? R / px : r;
    const cv = this.get(`glow|${rgb}|${R}`, R * 2, R * 2, 1, 1, (g) => paintGlow(g, rgb, R), 0);
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    if (cv) c.drawImage(cv, Math.round((x - half) * px) / px, Math.round((y - half) * px) / px, half * 2, half * 2);
    else {
      c.fillStyle = `rgb(${rgb})`;
      c.fillRect(x - half, y - half, half * 2, half * 2);
    }
    c.globalAlpha = 1;
  }

  /** Width of a piece of text in the current lettering. */
  width(c: Ctx, s: string, size: number): number {
    return inkOf(c, this.face, s, size).w;
  }

  /** Ready-made text, centred on (x, y). Respects the current globalAlpha. */
  text(c: Ctx, s: string, x: number, y: number, size: number, o: TextStyle = {}) {
    const { px, face } = this;
    const key = `text|${s}|${size.toFixed(1)}|${o.fill}|${o.fill2}|${o.stroke}|${o.lw}|${o.glow}|${o.rim}`;
    const dot = face.dots ? dotSize(size) : 0;
    const ready = this.items.get(key)?.cv;
    let w: number;
    let h: number;
    if (ready) [w, h] = [ready.width / px, ready.height / px];
    else {
      const pad = (o.lw ?? 6) / 2 + (o.glow ? 26 : 4);
      const ink = inkOf(c, face, s, size, o.max);
      w = Math.ceil((ink.w + pad * 2) * px) / px;
      h = Math.ceil((ink.h + pad * 2) * px) / px;
    }
    this.stamp(c, key, x - w / 2, y - h / 2, w, h, (g) => drawText(g, face, s, w / 2, h / 2, size, o), dot);
  }
}

function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null; // the tests draw straight to a fake context
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, w);
  cv.height = Math.max(1, h);
  return cv;
}

function paintGlow(c: Ctx, rgb: string, r: number) {
  const g = c.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, `rgba(${rgb},1)`);
  g.addColorStop(0.18, `rgba(${rgb},0.62)`);
  g.addColorStop(0.45, `rgba(${rgb},0.2)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(0, 0, r * 2, r * 2);
}

/** A bundled picture; gives null until the browser has it ready. */
export function picture(url: string): () => HTMLImageElement | null {
  const img = new Image();
  img.src = url;
  return () => (img.complete && img.naturalWidth > 0 ? img : null);
}
