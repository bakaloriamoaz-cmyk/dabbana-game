// Chooses how many pixels to draw. Every device starts sharp; one that cannot keep up gets a
// slightly smaller picture (stretched to the same size on screen) until the game runs smoothly.

/** Most screen pixels per game unit, from sharpest to lightest. */
export const CAPS = [2.5, 2, 1.5, 1.1];

const WINDOW = 45; // frames looked at before deciding
const WARM_UP = 12; // frames ignored after a change, while everything is painted again
const SLOW_MS = 22; // a frame longer than this is visibly late on a 60 Hz screen
const SLOW_AVG = 20.5; // on average; just above the 20 ms of a 50 Hz screen
const HICCUP_MS = 250; // the tab was hidden or the computer was asleep: not our fault

export class Quality {
  private n = 0;
  private sum = 0;
  private slow = 0;
  private skip = WARM_UP;
  private good = 0;
  private from: { level: number; avg: number } | null = null;
  private retried = new Set<number>();
  private fixed = false;

  constructor(public level = 0) {
    if (!(level in CAPS)) this.level = 0;
  }
  get cap() {
    return CAPS[this.level];
  }

  /** Report one frame time and the current pixels per unit. True means the cap has changed. */
  frame(ms: number, px: number): boolean {
    if (this.fixed) return false;
    if (ms > HICCUP_MS) {
      this.restart();
      return false;
    }
    if (this.skip > 0) {
      this.skip--;
      return false;
    }
    this.n++;
    this.sum += ms;
    if (ms > SLOW_MS) this.slow++;
    if (this.n < WINDOW) return false;

    const avg = this.sum / this.n;
    const late = this.slow >= WINDOW * 0.4 || avg > SLOW_AVG;
    this.n = this.sum = this.slow = 0;
    if (!late) {
      if (++this.good > 1) this.from = null;
      return false;
    }
    this.good = 0;
    this.from ??= { level: this.level, avg };
    const next = CAPS.findIndex((cap) => cap < px - 0.05);
    if (next > this.level) return this.set(next);
    // Smallest size and still late. If the size made no difference at all, the limit is elsewhere
    // (a 30 Hz screen, battery saver), so give the sharp picture back. Either way leave it alone.
    this.fixed = true;
    return avg > this.from.avg * 0.97 && this.from.level !== this.level && this.set(this.from.level);
  }

  /** Call between runs: after a good smooth stretch, give the next sharper level one more chance. */
  retry(): boolean {
    const up = this.level - 1;
    if (this.fixed || up < 0 || this.good < 12 || this.retried.has(up)) return false;
    this.retried.add(up);
    return this.set(up);
  }

  private set(level: number): true {
    this.level = level;
    this.good = 0;
    this.restart();
    return true;
  }
  private restart() {
    this.n = this.sum = this.slow = 0;
    this.skip = WARM_UP;
  }
}
