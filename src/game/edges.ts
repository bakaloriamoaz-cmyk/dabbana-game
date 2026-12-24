import { GROUND_H, H, W, type Theme, type View } from "./common";

/** One frame of the game, as far as it can be seen outside the picture. */
export interface Scene {
  view: View;
  theme: Theme;
  pillars: (v: View) => void;
  flyer: (v: View) => void;
  /** How far the picture is shaken, in game units. */
  jolt: [number, number];
  /** Colours laid over the whole picture (a pause, a flash). */
  veils: string[];
}

/** Above this the sky would be higher than the hanging pillars are long. */
const MAX_SKY = 150;

/**
 * Fills a screen that is taller than the picture, such as a phone held upright: the sky and the pillars
 * that hang from it go on upward, and the ground goes on downward as its own mirror image. The style
 * draws both itself, on two more canvases.
 */
export class Edges {
  private sky: CanvasRenderingContext2D | null;
  private soil: CanvasRenderingContext2D | null;
  private px = 1;
  private up = 0;
  private down = 0;
  private fade: { of: string; paint: CanvasGradient } | null = null;

  constructor(
    private above: HTMLCanvasElement,
    private below: HTMLCanvasElement
  ) {
    this.sky = above.getContext("2d", { alpha: false });
    this.soil = below.getContext("2d", { alpha: false });
  }

  /** `width` and `spare` (what is left above and below) in CSS pixels, `px` screen pixels per game unit. */
  fit(width: number, spare: number, px: number) {
    const unit = width / W;
    const down = Math.min(Math.round(spare * 0.4), Math.floor(GROUND_H * unit));
    const up = Math.min(spare - down, Math.floor(MAX_SKY * unit));
    this.px = px;
    this.up = this.place(this.above, width, up);
    this.down = this.place(this.below, width, down);
    this.fade = null;
  }
  /** Returns the height in canvas pixels. */
  private place(el: HTMLCanvasElement, width: number, height: number): number {
    const on = height > 1;
    el.style.display = on ? "block" : "none";
    el.style.width = `${width}px`;
    el.style.height = `${height}px`;
    el.width = on ? Math.round(W * this.px) : 0;
    el.height = on ? Math.round((height / width) * W * this.px) : 0;
    return el.height;
  }

  paint(s: Scene) {
    if (this.sky && this.up) this.paintSky(this.sky, s);
    if (this.soil && this.down) this.paintSoil(this.soil, s);
  }

  private paintSky(c: CanvasRenderingContext2D, { view, theme, pillars, flyer, jolt, veils }: Scene) {
    const { px, up, above } = this;
    const w = above.width;
    const at = (y: number) => c.setTransform(px, 0, 0, px, Math.round(jolt[0] * px), y + Math.round(jolt[1] * px));
    const v: View = { ...view, c, top: -up / px };

    // the first row of the picture, stretched upward…
    c.save();
    c.beginPath();
    c.rect(0, up - 1, w, 1);
    c.clip();
    at(up - 1);
    theme.background(v);
    c.restore();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(above, 0, up - 1, w, 1, 0, 0, w, up - 1);
    // …losing its detail on the way
    const zenith = typeof theme.zenith === "string" ? theme.zenith : theme.zenith(view);
    if (this.fade?.of !== zenith) {
      const paint = c.createLinearGradient(0, 0, 0, up);
      paint.addColorStop(0, `rgba(${zenith},1)`);
      paint.addColorStop(0.45, `rgba(${zenith},1)`);
      paint.addColorStop(0.8, `rgba(${zenith},0.7)`);
      paint.addColorStop(1, `rgba(${zenith},0)`);
      this.fade = { of: zenith, paint };
    }
    c.fillStyle = this.fade.paint;
    c.fillRect(0, 0, w, up);

    c.save();
    at(up);
    pillars(v);
    if (view.flyY < 40) flyer(v);
    c.restore();
    this.cover(c, w, up, veils);
  }

  private paintSoil(c: CanvasRenderingContext2D, { view, theme, jolt, veils }: Scene) {
    const { px, down, below } = this;
    c.save();
    c.setTransform(px, 0, 0, px, Math.round(jolt[0] * px), down + Math.round((jolt[1] - H) * px));
    theme.ground({ ...view, c }); // shown upside down (index.css), so it joins on
    c.restore();
    this.cover(c, below.width, down, veils);
  }

  private cover(c: CanvasRenderingContext2D, w: number, h: number, veils: string[]) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    for (const veil of veils) {
      c.fillStyle = veil;
      c.fillRect(0, 0, w, h);
    }
  }
}
