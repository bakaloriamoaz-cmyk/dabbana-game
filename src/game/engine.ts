import { Sfx } from "./sfx";
import { createThemes } from "./themes";
import { circleHitsPoly, gapAt, speedAt } from "./rules";
import { Art, drawText, type TextStyle } from "./art";
import { Edges } from "./edges";
import { GROUND_Y, H, PILLAR_W, W, diamond, poly, rr, star8, type IconName, type PillarView, type Theme, type View } from "./common";
import { FACES, type Face } from "./fonts";
import { Quality } from "./quality";

export { W, H } from "./common";

// ───────────────────── Flappy Anything – game engine ─────────────────────
// An original one-button flyer. The rules/physics live here; every look is a theme.
// Everything is drawn on a canvas. Whatever does not change from frame to frame is painted once
// (see art.ts) and then copied, which keeps slow machines smooth. The sounds are synthesized and
// the pictures are inlined in the build, so it runs completely offline.

const FLY_HOME_X = 104;
const FLY_R = 10;
const GRAVITY = 0.42;
const FLAP_V = -7.2;
const MAX_FALL = 10.5;
const SPACING = 205;
const STEP = 1000 / 60;
const THEME_KEY = "flappy-style"; // a new name, so that everyone starts once in the new main style
const QUALITY_KEY = "dabbana-quality";
/** Ticks the result screen ignores restart/menu presses, so the last frantic flaps don't skip it. */
const OVER_GUARD = 20;

type Mode = "menu" | "ready" | "playing" | "dying" | "over" | "paused";
type BtnId = "play" | "retry" | "menu" | "mute" | "pause" | "resume" | "themePrev" | "themeNext";

interface Btn {
  id: BtnId;
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Pillar {
  id: number;
  x: number;
  gapY: number;
  gap: number;
  passed: boolean;
  pal: number;
}
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  grav: number;
}
const TENT_COLORS = ["#c8372d", "#e8b32f", "#1f8a8a", "#e8e0c8"];

const HELP: [string, string] = ["مسافة · ضغطة · لمسة = رفرفة", "P وقفة   M صوت   F ملء الشاشة   T ستايل"];
const PAUSE_VEIL = "rgba(25,8,35,0.62)";
const MEDALS: { name: string; at: number; c0: string; c1: string }[] = [
  { name: "برونزية", at: 10, c0: "#f6c08e", c1: "#b3622f" },
  { name: "فضية", at: 20, c0: "#ffffff", c1: "#8f9bb0" },
  { name: "ذهبية", at: 30, c0: "#fff0a0", c1: "#d9971a" },
  { name: "ملكية", at: 40, c0: "#d8c4ff", c1: "#7b4fd6" },
];

export class Game {
  private ctx: CanvasRenderingContext2D;
  private sfx = new Sfx();
  private raf = 0;
  private last = 0;
  private acc = 0;
  private px = 1;
  private cssW = W;
  private cssH = H;
  private spare = 0; // CSS pixels left above and below
  private art = new Art();
  private quality = new Quality();
  // Screens rarely refresh at exactly 60 Hz, so each frame shows a point `mix` of the way (0…1)
  // from the state one tick ago to the current one.
  private mix = 1;
  private was = { bg: 0, x: W / 2, y: 330, rot: 0, phase: 0 };
  private shift = 0; // how far the pillars moved in the last tick

  mode: Mode = "menu";
  private t = 0;
  private bg = 0;
  private nextId = 1;

  private themes: Theme[];
  private themeIdx = 0;
  private bests: Record<string, number> = {};
  private view: View;

  private flyX = W / 2;
  private flyY = 330;
  private vy = 0;
  private rot = 0;
  private phase = 0;
  private flapT = 0;
  private landed = false;

  private pillars: Pillar[] = [];
  private parts: Particle[] = [];
  private score = 0;
  private newBest = false;
  private overTitle = "";
  private shake = 0;
  private flash = 0;
  private pop = 0;
  private overT = 0;
  private deadT = 0;

  private buttons: Btn[] = [];
  private hover: BtnId | null = null;

  /** Played with a finger: no keys to explain. */
  private touch = /Android|iPhone|iPad/.test(navigator.userAgent) || !!window.matchMedia?.("(pointer: coarse)").matches;

  /**
   * `onStyle` hears the lettering of the current style, now and whenever it changes.
   * `edges` fill what a tall phone screen leaves above and below the picture.
   */
  constructor(
    private canvas: HTMLCanvasElement,
    private onStyle: (face: Face) => void = () => undefined,
    private edges?: Edges
  ) {
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Canvas 2D not supported");
    this.ctx = ctx;
    this.view = { c: ctx, art: this.art, t: 0, bg: 0, flyX: this.flyX, flyY: this.flyY, vy: 0, top: 0, run: 0 };
    this.themes = createThemes();
    try {
      const saved = localStorage.getItem(THEME_KEY);
      const i = this.themes.findIndex((th) => th.id === saved);
      if (i >= 0) this.themeIdx = i;
      this.quality = new Quality(parseInt(localStorage.getItem(QUALITY_KEY) || "0", 10));
    } catch {
      /* ignore */
    }
    for (const th of this.themes) {
      let b: number;
      try {
        const raw = localStorage.getItem(`dabbana-best-${th.id}`) ?? (th.id === "cairo" ? localStorage.getItem("dabbana-best") : null);
        b = parseInt(raw || "0", 10) || 0;
      } catch {
        b = 0;
      }
      this.bests[th.id] = b;
    }
    this.dress();
  }

  private get theme(): Theme {
    return this.themes[this.themeIdx];
  }
  private get best(): number {
    return this.bests[this.theme.id] ?? 0;
  }

  /** Take on the sounds and the lettering of the current style. */
  private dress() {
    this.sfx.use(this.theme.id);
    this.art.face = FACES[this.theme.id];
    this.onStyle(this.art.face);
  }
  /** Switch the visual style (index into the theme list). */
  setTheme(i: number) {
    const n = this.themes.length;
    this.themeIdx = ((i % n) + n) % n;
    this.dress();
    this.parts = [];
    this.art.reset();
    try {
      localStorage.setItem(THEME_KEY, this.theme.id);
    } catch {
      /* ignore */
    }
  }
  private cycleTheme(dir: number) {
    this.setTheme(this.themeIdx + dir);
    this.sfx.play("click");
  }

  // ───────────── lifecycle ─────────────
  start() {
    this.last = 0;
    this.raf = requestAnimationFrame(this.loop);
  }
  destroy() {
    cancelAnimationFrame(this.raf);
    this.sfx.close();
  }
  /** The text has to be painted again once its font is there. */
  fontReady() {
    this.art.reset();
  }
  resize(cssW: number, cssH: number) {
    const scale = Math.max(0.1, Math.min(cssW / W, cssH / H));
    this.cssW = Math.floor(W * scale);
    this.cssH = Math.floor(H * scale);
    this.spare = Math.max(0, Math.floor(cssH) - this.cssH);
    this.fit();
  }
  /** Size the picture for the screen, within what the device can draw smoothly. */
  private fit() {
    const { canvas, cssW, cssH } = this;
    const px = Math.min((cssW / W) * (window.devicePixelRatio || 1), this.quality.cap);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.width = Math.round(W * px);
    canvas.height = Math.round(H * px);
    this.px = this.art.px = canvas.width / W;
    this.edges?.fit(cssW, this.spare, this.px);
    this.art.reset();
  }
  private refit() {
    this.fit();
    this.last = 0; // painting everything again takes a moment; don't let the game jump ahead
    try {
      localStorage.setItem(QUALITY_KEY, String(this.quality.level));
    } catch {
      /* ignore */
    }
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const ms = this.last ? now - this.last : 0;
    this.last = now;
    if (ms > 0 && this.quality.frame(ms, this.px)) this.refit();

    const dt = Math.min(100, ms);
    let ticks = Math.round(dt / STEP);
    if (ticks > 0 && Math.abs(dt - ticks * STEP) < 2) {
      // a 60 Hz screen (or a clean fraction of it): whole ticks, no stutter from timer jitter
      this.acc = 0;
      this.mix = 1;
    } else {
      this.acc += dt;
      ticks = Math.floor(this.acc / STEP);
      this.acc -= ticks * STEP;
      this.mix = this.acc / STEP;
    }
    for (; ticks > 0; ticks--) this.update();
    this.render();
  };

  // ───────────── input ─────────────
  private toLocal(clientX: number, clientY: number) {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * W, y: ((clientY - r.top) / r.height) * H };
  }
  private hit(x: number, y: number): Btn | null {
    for (const b of this.buttons) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    return null;
  }
  pointerDown(clientX: number, clientY: number) {
    this.sfx.unlock();
    const p = this.toLocal(clientX, clientY);
    const b = this.hit(p.x, p.y);
    if (b) this.press(b.id);
    else this.flap();
  }
  pointerMove(clientX: number, clientY: number) {
    const p = this.toLocal(clientX, clientY);
    const b = this.hit(p.x, p.y);
    this.hover = b ? b.id : null;
    this.canvas.style.cursor = b ? "pointer" : "default";
  }
  key(code: string, repeat: boolean) {
    this.sfx.unlock();
    switch (code) {
      case "Space":
      case "ArrowUp":
      case "KeyW":
        if (!repeat) this.flap();
        break;
      case "Enter":
        if (!repeat && (this.mode === "menu" || this.mode === "over" || this.mode === "paused")) this.flap();
        break;
      case "ArrowRight":
      case "KeyT":
        if (this.mode === "menu") this.cycleTheme(1);
        break;
      case "ArrowLeft":
        if (this.mode === "menu") this.cycleTheme(-1);
        break;
      case "KeyP":
        if (!repeat) this.togglePause();
        break;
      case "Escape":
        if (this.mode === "playing" || this.mode === "paused") this.togglePause();
        else if (this.mode === "over" && this.overT > 12) this.toMenu();
        break;
      case "KeyM":
        if (!repeat) this.sfx.toggleMute();
        break;
      case "KeyF":
        if (!repeat) this.toggleFullscreen();
        break;
    }
  }
  /** The Back button of a phone. False when there is nothing left to go back to. */
  back(): boolean {
    if (this.mode === "menu") return false;
    if (this.mode === "playing") this.mode = "paused";
    else if (this.mode !== "dying") this.toMenu();
    return true;
  }
  blur() {
    if (this.mode === "playing") this.mode = "paused";
  }
  private toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  }
  private togglePause() {
    if (this.mode === "playing") this.mode = "paused";
    else if (this.mode === "paused") this.mode = "playing";
  }
  private press(id: BtnId) {
    if (this.mode === "over" && id !== "mute" && this.overT <= OVER_GUARD) return;
    switch (id) {
      case "play":
      case "retry":
        this.sfx.play("click");
        this.toReady();
        break;
      case "menu":
        this.sfx.play("click");
        this.toMenu();
        break;
      case "mute":
        this.sfx.toggleMute();
        break;
      case "pause":
      case "resume":
        this.sfx.play("click");
        this.togglePause();
        break;
      case "themePrev":
        this.cycleTheme(-1);
        break;
      case "themeNext":
        this.cycleTheme(1);
        break;
    }
  }

  private resetRun() {
    if (this.mode === "over") this.view.run++;
    this.score = 0;
    this.newBest = false;
    this.pillars = [];
    this.parts = [];
    this.vy = 0;
    this.rot = 0;
    this.landed = false;
    this.deadT = 0;
    this.overT = 0;
    this.pop = 0;
  }
  private toMenu() {
    this.resetRun();
    this.mode = "menu";
    if (this.quality.retry()) this.refit();
  }
  private toReady() {
    this.resetRun();
    this.mode = "ready";
  }

  private flap() {
    switch (this.mode) {
      case "menu":
        this.sfx.play("click");
        this.toReady();
        break;
      case "ready":
        this.mode = "playing";
        this.doFlap();
        break;
      case "playing":
        this.doFlap();
        break;
      case "over":
        if (this.overT > OVER_GUARD) {
          this.sfx.play("click");
          this.toReady();
        }
        break;
      case "paused":
        this.mode = "playing";
        break;
    }
  }
  private doFlap() {
    this.vy = FLAP_V;
    this.flapT = 14;
    this.sfx.play("flap", 0.95 + Math.random() * 0.1);
    for (let i = 0; i < 4 && !this.theme.plain; i++) {
      this.parts.push({
        x: this.flyX - 6,
        y: this.flyY + 6,
        vx: -0.4 - Math.random() * 1.2,
        vy: 0.3 + Math.random() * 1.4,
        life: 22,
        max: 22,
        size: 1 + Math.random() * 1.3,
        color: this.theme.trail,
        grav: 0.02,
      });
    }
  }

  // ───────────── simulation ─────────────
  private update() {
    const was = this.was;
    was.bg = this.bg;
    was.x = this.flyX;
    was.y = this.flyY;
    was.rot = this.rot;
    was.phase = this.phase;
    this.shift = 0;
    this.t++;
    if (this.shake > 0) this.shake = this.shake < 0.3 ? 0 : this.shake * 0.88;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - 0.06);
    if (this.pop > 0) this.pop = Math.max(0, this.pop - 0.06);
    if (this.mode === "paused") return;

    const scrolling = this.mode === "menu" || this.mode === "ready" || this.mode === "playing";
    const spd = this.mode === "playing" ? speedAt(this.score) : scrolling ? 1.8 : 0;
    this.bg += spd;

    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.x += p.vx - (this.mode === "playing" ? spd * 0.35 : 0);
      p.y += p.vy;
      p.vy += p.grav;
      if (--p.life <= 0) this.parts.splice(i, 1);
    }

    this.phase += this.mode === "dying" || this.mode === "over" ? 0.05 : this.flapT > 0 ? 1.5 : 1.1;
    if (this.flapT > 0) this.flapT--;

    const targetX = this.mode === "menu" ? W / 2 : FLY_HOME_X;
    this.flyX += (targetX - this.flyX) * 0.12;

    switch (this.mode) {
      case "menu":
      case "ready": {
        const baseY = this.mode === "menu" ? 330 : 300;
        const target = baseY + Math.sin(this.t * 0.07) * 9;
        this.flyY += (target - this.flyY) * 0.15;
        this.rot = Math.sin(this.t * 0.07) * 0.08;
        this.vy = 0;
        break;
      }
      case "playing":
        this.updatePlaying(spd);
        break;
      case "dying":
        this.updateDying();
        break;
      case "over":
        this.overT++;
        break;
    }
  }

  private updatePlaying(spd: number) {
    this.vy = Math.min(MAX_FALL, this.vy + GRAVITY);
    this.flyY += this.vy;
    this.rot += (Math.max(-0.45, Math.min(1.1, this.vy * 0.07)) - this.rot) * 0.25;
    if (this.flyY - FLY_R < 0) {
      this.flyY = FLY_R;
      if (this.vy < 0) this.vy = 0;
    }

    if (this.t % 4 === 0 && !this.theme.plain) {
      this.parts.push({
        x: this.flyX - 14,
        y: this.flyY + 1,
        vx: -0.4,
        vy: (Math.random() - 0.5) * 0.3,
        life: 22,
        max: 22,
        size: 1.8,
        color: this.theme.trail,
        grav: 0,
      });
    }

    const lastP = this.pillars[this.pillars.length - 1];
    if (!lastP || lastP.x <= W + 30 - SPACING) {
      const gap = gapAt(this.score);
      let lo = 84 + gap / 2;
      let hi = GROUND_Y - 84 - gap / 2;
      if (lastP) {
        lo = Math.max(lo, lastP.gapY - 170);
        hi = Math.min(hi, lastP.gapY + 170);
      }
      this.pillars.push({
        id: this.nextId++,
        x: lastP ? lastP.x + SPACING : W + 110,
        gapY: lo + Math.random() * Math.max(0, hi - lo),
        gap,
        passed: false,
        pal: Math.floor(this.score / 10) % 4,
      });
    }

    this.shift = spd;
    const pw = this.theme.pillarWidth ?? PILLAR_W;
    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const p = this.pillars[i];
      p.x -= spd;
      if (p.x + pw < -20) {
        this.pillars.splice(i, 1);
        continue;
      }
      if (!p.passed && p.x + pw < this.flyX - FLY_R) {
        p.passed = true;
        this.score++;
        this.pop = 1;
        this.sfx.play(this.score % 10 === 0 ? "level" : "score");
        for (let k = 0; k < 7 && !this.theme.plain; k++) {
          const a = Math.random() * 6.28;
          this.parts.push({
            x: this.flyX,
            y: this.flyY,
            vx: Math.cos(a) * (0.6 + Math.random() * 1.6),
            vy: Math.sin(a) * (0.6 + Math.random() * 1.6),
            life: 28,
            max: 28,
            size: 1.5 + Math.random() * 1.5,
            color: "255,222,120",
            grav: 0,
          });
        }
      }
    }

    const r = FLY_R * 0.9;
    for (const p of this.pillars) {
      if (p.x > this.flyX + FLY_R + 8 || p.x + pw < this.flyX - FLY_R - 8) continue;
      const shapes = this.theme.hit(p);
      if (circleHitsPoly(this.flyX, this.flyY, r, shapes.bottom) || circleHitsPoly(this.flyX, this.flyY, r, shapes.top)) {
        this.die(false);
        return;
      }
    }
    if (this.flyY + FLY_R >= GROUND_Y) {
      this.flyY = GROUND_Y - FLY_R;
      this.die(true);
    }
  }

  private die(byGround: boolean) {
    if (this.mode !== "playing") return;
    this.mode = "dying";
    this.deadT = 0;
    this.sfx.play("hit");
    this.shake = 12;
    this.flash = 1;
    const colors = this.theme.death;
    for (let i = 0; i < 26 && !this.theme.plain; i++) {
      const a = Math.random() * 6.28;
      const s = 1 + Math.random() * 4.5;
      this.parts.push({
        x: this.flyX,
        y: this.flyY,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 1,
        life: 40 + Math.random() * 20,
        max: 60,
        size: 1.4 + Math.random() * 2.4,
        color: colors[i % colors.length],
        grav: 0.1,
      });
    }
    const titles = this.theme.overTitles;
    this.overTitle = titles && titles.length ? titles[Math.floor(Math.random() * titles.length)] : this.theme.overTitle;
    const id = this.theme.id;
    if (this.score > (this.bests[id] ?? 0)) {
      this.bests[id] = this.score;
      this.newBest = true;
      try {
        localStorage.setItem(`dabbana-best-${id}`, String(this.score));
      } catch {
        /* ignore */
      }
    }
    if (byGround) {
      this.vy = 0;
      this.rot = Math.PI;
      this.landed = true;
      this.sfx.play("thud");
    } else {
      this.vy = -3;
      this.sfx.play("fall");
    }
  }

  private updateDying() {
    if (!this.landed) {
      this.vy = Math.min(MAX_FALL + 2, this.vy + GRAVITY);
      this.flyY += this.vy;
      this.rot = Math.min(Math.PI, this.rot + 0.12);
      if (this.flyY + FLY_R >= GROUND_Y) {
        this.flyY = GROUND_Y - FLY_R;
        this.landed = true;
        this.rot = Math.PI;
        this.shake = 6;
        this.sfx.play("thud");
      }
    } else if (++this.deadT > 16) {
      this.mode = "over";
      this.overT = 0;
    }
  }

  // ───────────── drawing helpers ─────────────
  private text(s: string, x: number, y: number, size: number, o: TextStyle = {}) {
    this.art.text(this.ctx, s, x, y, size, o);
  }
  /** Text inside a drawing that is itself painted once. */
  private write(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, o: TextStyle = {}) {
    drawText(c, this.art.face, s, x, y, size, o);
  }

  private button(id: BtnId, x: number, y: number, w: number, h: number, label: string, primary: boolean) {
    this.buttons.push({ id, x, y, w, h });
    const hov = this.hover === id;
    const own = this.theme.controls;
    if (own) return own.button(this.view, x, y, w, h, label, primary, hov);
    this.art.stamp(this.ctx, `btn|${label}|${w}|${h}|${primary}|${hov}`, x - 4, y - 5, w + 8, h + 14, (c) => {
      c.translate(4, 5);
      const dy = hov ? -2 : 0;
      rr(c, 0, 5, w, h, h / 2);
      c.fillStyle = "rgba(5,0,20,0.4)";
      c.fill();
      const g = c.createLinearGradient(0, dy, 0, dy + h);
      if (primary) {
        g.addColorStop(0, hov ? "#fff3bd" : "#ffe594");
        g.addColorStop(0.5, hov ? "#ffc27a" : "#ffb35c");
        g.addColorStop(1, hov ? "#ff8f5e" : "#fb7443");
      } else {
        g.addColorStop(0, hov ? "rgba(255,255,255,0.34)" : "rgba(255,255,255,0.22)");
        g.addColorStop(1, hov ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.08)");
      }
      rr(c, 0, dy, w, h, h / 2);
      c.fillStyle = g;
      c.fill();
      if (primary) {
        // glossy top half
        const s = c.createLinearGradient(0, dy + 3, 0, dy + h * 0.52);
        s.addColorStop(0, "rgba(255,255,255,0.65)");
        s.addColorStop(1, "rgba(255,255,255,0.05)");
        rr(c, 7, dy + 3.5, w - 14, h * 0.46, h * 0.23);
        c.fillStyle = s;
        c.fill();
      }
      rr(c, 0, dy, w, h, h / 2);
      c.lineWidth = 2;
      c.strokeStyle = primary ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.35)";
      c.stroke();
      // long (theme-specific) labels are written smaller, so they always fit inside the button
      this.write(c, label, w / 2, h / 2 + dy + 1, h * 0.46, { fill: primary ? "#4a1a2e" : "#fff", max: w - 26 });
    });
  }

  /** Round button; `icon` is drawn around (0, 0). */
  private roundBtn(id: BtnId, name: string, cx: number, cy: number, r: number, icon: (c: CanvasRenderingContext2D) => void) {
    this.buttons.push({ id, x: cx - r, y: cy - r, w: r * 2, h: r * 2 });
    const hov = this.hover === id;
    const m = r + 2;
    this.art.stamp(this.ctx, `round|${name}|${hov}`, cx - m, cy - m, m * 2, m * 2, (c) => {
      c.translate(m, m);
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.fillStyle = hov ? "rgba(255,255,255,0.3)" : "rgba(30,10,40,0.5)";
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = "rgba(255,255,255,0.45)";
      c.stroke();
      c.fillStyle = "#fff";
      c.strokeStyle = "#fff";
      c.lineWidth = 2;
      c.lineCap = "round";
      icon(c);
    });
  }

  /** A round button in the look of the style. True if the style has drawn it itself. */
  private ownIcon(id: BtnId, cx: number, cy: number, r: number, name: IconName): boolean {
    const own = this.theme.controls;
    if (!own) return false;
    this.buttons.push({ id, x: cx - r, y: cy - r, w: r * 2, h: r * 2 });
    own.icon(this.view, cx, cy, name, this.hover === id);
    return true;
  }

  private iconButton(id: BtnId, cx: number, cy: number, icon: "pause" | "play" | "sound" | "mute") {
    if (this.ownIcon(id, cx, cy, 18, icon)) return;
    this.roundBtn(id, icon, cx, cy, 18, (c) => {
      if (icon === "pause") {
        c.fillRect(-6, -7, 4.5, 14);
        c.fillRect(1.5, -7, 4.5, 14);
      } else if (icon === "play") {
        poly(c, [
          [-5, -8],
          [8, 0],
          [-5, 8],
        ]);
        c.fill();
      } else {
        poly(c, [
          [-9, -3.5],
          [-5, -3.5],
          [0, -8],
          [0, 8],
          [-5, 3.5],
          [-9, 3.5],
        ]);
        c.fill();
        c.beginPath();
        if (icon === "sound") {
          c.arc(1, 0, 5, -0.9, 0.9);
          c.moveTo(1 + 9 * Math.cos(0.9), -9 * Math.sin(0.9));
          c.arc(1, 0, 9, -0.9, 0.9);
        } else {
          c.moveTo(4, -4);
          c.lineTo(11, 4);
          c.moveTo(11, -4);
          c.lineTo(4, 4);
        }
        c.stroke();
      }
    });
  }

  // ───────────── scene ─────────────
  private render() {
    const c = this.ctx;
    const v = this.view;
    const { was, mix } = this;
    const at = (from: number, to: number) => from + (to - from) * mix;
    const x = at(was.x, this.flyX);
    const y = at(was.y, this.flyY);
    v.t = this.t - 1 + mix;
    v.bg = at(was.bg, this.bg);
    v.flyX = x;
    v.flyY = y;
    v.vy = this.vy;
    this.art.nextFrame();
    c.setTransform(this.px, 0, 0, this.px, 0, 0);
    c.imageSmoothingEnabled = true;
    this.buttons = [];
    c.save();
    const jolt: [number, number] = [0, 0];
    if (this.shake > 0) {
      for (const i of [0, 1]) jolt[i] = Math.round((Math.random() - 0.5) * this.shake * this.px) / this.px;
      c.translate(...jolt);
    }
    const th = this.theme;
    const behind = this.shift * (1 - mix);
    const pillars = (view: View) => {
      for (const p of this.pillars) {
        const pv: PillarView = this.pillarView;
        pv.id = p.id;
        pv.x = p.x + behind;
        pv.gapY = p.gapY;
        pv.gap = p.gap;
        pv.pal = p.pal;
        th.pillar(view, pv);
      }
    };
    const flyer = (view: View) => th.character(view, x, y, at(was.rot, this.rot), at(was.phase, this.phase), this.mode === "dying" || this.mode === "over");
    th.background(v);
    pillars(v);
    th.ground(v);
    this.drawParticles();
    flyer(v);
    this.drawUI();
    c.restore();
    const veils = this.mode === "paused" ? [PAUSE_VEIL] : [];
    if (this.flash > 0) {
      c.fillStyle = `rgba(255,255,255,${this.flash * 0.65})`;
      c.fillRect(0, 0, W, H);
      veils.push(c.fillStyle as string);
    }
    this.edges?.paint({ view: v, theme: th, pillars, flyer, jolt, veils });
  }
  private pillarView: PillarView = { id: 0, x: 0, gapY: 0, gap: 0, pal: 0 };

  private drawParticles() {
    if (!this.parts.length) return;
    const c = this.ctx;
    const th = this.theme;
    const back = 1 - this.mix;
    c.save();
    if (th.additive) c.globalCompositeOperation = "lighter";
    for (const p of this.parts) {
      const a = Math.max(0, Math.min(1, p.life / p.max));
      const s = p.size * (0.4 + 0.6 * a);
      const x = p.x - p.vx * back;
      const y = p.y - p.vy * back;
      if (th.additive) this.art.glow(c, p.color, x, y, s * 3.4, a);
      else if (th.id === "retro") {
        c.globalAlpha = a;
        c.fillStyle = `rgb(${p.color})`;
        const q = Math.max(2, Math.round(s) * 2);
        c.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, q, q);
      } else {
        c.globalAlpha = a;
        const r = s * 1.25; // the dot fills 8 of the 10 units of its picture
        this.dot(c, p.color, x, y, r);
      }
    }
    c.restore();
  }
  /** Outlined comic-style dot. */
  private dot(c: CanvasRenderingContext2D, rgb: string, x: number, y: number, r: number) {
    c.save();
    c.translate(x, y);
    c.scale(r / 10, r / 10);
    this.art.stamp(c, `dot|${rgb}`, -10, -10, 20, 20, (g) => {
      g.beginPath();
      g.arc(10, 10, 8, 0, Math.PI * 2);
      g.fillStyle = `rgb(${rgb})`;
      g.fill();
      g.lineWidth = 2.6;
      g.strokeStyle = "rgba(43,23,16,0.8)";
      g.stroke();
    });
    c.restore();
  }

  // ───────────── UI ─────────────
  private drawUI() {
    const c = this.ctx;
    const ui = this.theme.ui;
    const head = (what: "ready" | "pause"): TextStyle =>
      ui.heads?.[what] ?? { fill: ui.t0, fill2: ui.t1, stroke: ui.stroke, lw: 9, glow: ui.glow };
    switch (this.mode) {
      case "menu":
        this.drawMenu();
        break;
      case "ready":
        this.text(this.theme.strings?.ready ?? "اتجهّز!", W / 2, 140, 46, head("ready"));
        this.text(this.theme.strings?.readyHint ?? (this.touch ? "المس الشاشة عشان تطيّر" : "دوس مسافة أو اضغط عشان تطيّر"), W / 2, 192, 17, { fill: "#fff", stroke: ui.stroke, lw: 5 });
        if (this.theme.controls) this.theme.controls.tap(this.view, W / 2, 440);
        else {
          const k = (this.t % 60) / 60;
          c.save();
          c.strokeStyle = `rgba(255,255,255,${0.85 * (1 - k)})`;
          c.lineWidth = 3;
          c.beginPath();
          c.arc(W / 2, 450, 14 + k * 26, 0, Math.PI * 2);
          c.stroke();
          c.fillStyle = "rgba(255,255,255,0.95)";
          c.beginPath();
          c.arc(W / 2, 450, 9, 0, Math.PI * 2);
          c.fill();
          c.lineWidth = 2;
          c.strokeStyle = ui.stroke;
          c.stroke();
          c.restore();
          this.text("دوس", W / 2, 494, 18, { fill: "#fff", stroke: ui.stroke, lw: 5 });
        }
        break;
      case "playing":
      case "dying":
      case "paused":
        this.drawScore();
        break;
      case "over":
        this.drawOver();
        break;
    }
    if (this.mode === "paused") {
      c.fillStyle = PAUSE_VEIL;
      c.fillRect(-10, -10, W + 20, H + 20);
      this.text("وقفة", W / 2, 250, 56, head("pause"));
      this.button("resume", 100, 300, 160, 54, "كمّل", true);
      this.text(this.touch ? "أو المس أي مكان" : "أو دوس P", W / 2, 380, 15, { fill: "rgba(255,255,255,0.8)" });
    }
    if (this.mode === "playing") this.iconButton("pause", 34, 34, "pause");
    if (this.mode === "paused") this.iconButton("pause", 34, 34, "play");
    this.iconButton("mute", W - 34, 34, this.sfx.muted ? "mute" : "sound");
  }

  private drawScore() {
    const th = this.theme;
    if (th.score) {
      th.score(this.view, this.score, this.pop);
      return;
    }
    const s = 1 + this.pop * 0.28;
    const c = this.ctx;
    c.save();
    c.translate(W / 2, 98);
    c.scale(s, s);
    this.text(String(this.score), 0, 0, 62, { fill: "#fff", stroke: th.ui.stroke, lw: 9, glow: th.ui.glow });
    c.restore();
  }

  private arrow(id: BtnId, cx: number, cy: number, dir: 1 | -1) {
    if (this.ownIcon(id, cx, cy, 18, dir > 0 ? "next" : "prev")) return;
    this.roundBtn(id, `arrow${dir}`, cx, cy, 17, (c) => {
      poly(c, [
        [dir * 6, 0],
        [-dir * 4, -8],
        [-dir * 4, 8],
      ]);
      c.fill();
    });
  }

  private drawPicker(y: number) {
    const ui = this.theme.ui;
    this.buttons.push({ id: "themeNext", x: 74, y, w: 212, h: 42 });
    const hov = this.hover === "themeNext";
    const own = this.theme.controls;
    if (own) own.picker(this.view, 74, y, 212, 42, this.theme.label, this.themeIdx, this.themes.length, hov);
    else this.art.stamp(this.ctx, `picker|${hov}`, 72, y - 2, 216, 46, (c) => {
      c.translate(2, 2);
      rr(c, 0, 0, 212, 42, 21);
      c.fillStyle = hov ? "rgba(255,255,255,0.22)" : "rgba(22,10,34,0.58)";
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = "rgba(255,255,255,0.4)";
      c.stroke();
      this.write(c, this.theme.label, 106, 17, 18, { fill: ui.t0 });
      // style dots, clear of the dots that hang below letters
      for (let i = 0; i < this.themes.length; i++) {
        c.fillStyle = i === this.themeIdx ? ui.t0 : "rgba(255,255,255,0.35)";
        c.beginPath();
        c.arc(106 + (i - (this.themes.length - 1) / 2) * 11, 35.5, 1.8, 0, Math.PI * 2);
        c.fill();
      }
    });
    this.arrow("themePrev", 48, y + 21, -1);
    this.arrow("themeNext", W - 48, y + 21, 1);
  }

  private drawMenu() {
    const c = this.ctx;
    const th = this.theme;
    const ui = th.ui;
    const bob = Math.sin(this.t * 0.04) * 3;
    const title = { fill: ui.t0, fill2: ui.t1, stroke: ui.stroke, lw: 13, glow: ui.glow, max: W - 34 };
    const face = this.art.face;
    const lead = 72 + (face.lead ?? 0);
    if (th.logo) th.logo(this.view, 152 + bob);
    else {
      this.text(th.title[0], W / 2, 186 - lead + bob, 68 * face.title, title);
      this.text(th.title[1], W / 2, 186 + bob, 68 * face.title, title);
    }
    this.text(th.subtitle, W / 2, 238 + bob, 18, { fill: "#fff", stroke: ui.stroke, lw: 5 });
    if (!th.controls) {
      c.fillStyle = ui.t0;
      star8(c, 34, 238 + bob, 8, this.t * 0.01);
      c.fill();
      star8(c, W - 34, 238 + bob, 8, -this.t * 0.01);
      c.fill();
    }
    this.drawPicker(th.controls ? 382 : 387);
    this.button("play", 90, 436, 180, 54, th.strings?.play ?? "يلّا بينا", true);
    this.text(`${th.strings?.best ?? "أحسن نتيجة"}: ${this.best}`, W / 2, 530, 20, { fill: ui.t0, stroke: ui.stroke, lw: 5 });
    if (this.touch) return;
    if (th.controls) return th.controls.help(this.view, GROUND_Y + 48, HELP);
    this.art.stamp(c, "help", 34, GROUND_Y + 51, W - 68, 35, (g) => {
      rr(g, 0, 0, W - 68, 35, 14);
      g.fillStyle = "rgba(22,10,34,0.62)";
      g.fill();
      this.write(g, HELP[0], W / 2 - 34, 11, 13, { fill: "#fff3d8" });
      this.write(g, HELP[1], W / 2 - 34, 27, 12, { fill: "#fff3d8", max: W - 92 });
    });
  }

  private drawOver() {
    const c = this.ctx;
    const px = 36;
    const py = 130;
    const pw = 288;
    const ph = 336;
    const k = Math.min(1, this.overT / 18);
    const ease = 1 - Math.pow(1 - k, 3);
    const title = this.overTitle || this.theme.overTitle;
    let tier = -1;
    for (let i = 0; i < MEDALS.length; i++) if (this.score >= MEDALS[i].at) tier = i;
    const { score, best, newBest } = this;
    const next = tier < MEDALS.length - 1 ? `الجاية: ${MEDALS[tier + 1].at}` : "";
    const own = this.theme.controls;
    c.save();
    c.globalAlpha = Math.min(1, this.overT / 10);
    c.translate(0, Math.round((1 - ease) * 60 * this.px) / this.px);
    if (own) own.result(this.view, px, py, pw, 270, { title, score, best, newBest, tier, next: next || MEDALS[tier].name });
    else this.art.stamp(c, `over|${title}|${this.score}|${this.best}|${this.newBest}`, px - 4, py - 4, pw + 8, ph + 16, (g) => {
      g.translate(4, 4);
      this.paintResult(g, pw, ph, title, tier, next);
    });
    this.button("retry", 52, py + 270, 142, 48, this.theme.strings?.retry ?? "من تاني", true);
    this.button("menu", 202, py + 270, 102, 48, this.theme.strings?.menu ?? "القائمة", false);
    c.restore();
  }

  /** The result panel without its buttons, w×h from (0, 0). */
  private paintResult(c: CanvasRenderingContext2D, w: number, h: number, title: string, tier: number, next: string) {
    const ui = this.theme.ui;
    rr(c, 0, 8, w, h, 24);
    c.fillStyle = "rgba(0,0,0,0.35)";
    c.fill();
    const pg = c.createLinearGradient(0, 0, 0, h);
    pg.addColorStop(0, ui.p0);
    pg.addColorStop(1, ui.p1);
    rr(c, 0, 0, w, h, 24);
    c.fillStyle = pg;
    c.fill();
    if (ui.band) {
      c.save();
      rr(c, 0, 0, w, h, 24);
      c.clip();
      c.fillStyle = "#1d2b4f";
      c.fillRect(0, 0, w, 18);
      for (let i = 0; i < w / 18 + 1; i++) {
        c.fillStyle = TENT_COLORS[i % 3];
        diamond(c, 9 + i * 18, 9, 8);
        c.fill();
        c.fillStyle = "rgba(255,246,216,0.9)";
        diamond(c, 9 + i * 18, 9, 2.6);
        c.fill();
      }
      c.restore();
    }
    rr(c, 0, 0, w, h, 24);
    c.lineWidth = 3;
    c.strokeStyle = ui.border;
    c.stroke();

    this.write(c, title, w / 2, 48, 28, { fill: ui.t0, fill2: ui.t1, glow: ui.glow, max: w - 48 });
    if (this.newBest) {
      rr(c, w / 2 - 76, 70, 152, 24, 12);
      c.fillStyle = "#ff7a4d";
      c.fill();
      this.write(c, "★ رقم قياسي جديد ★", w / 2, 83, 13, { fill: "#fff" });
    }

    this.paintMedal(c, 62, 166, 36, tier);
    this.write(c, tier >= 0 ? MEDALS[tier].name : "مفيش ميدالية", 62, 220, 14, { fill: tier >= 0 ? "#fff3c4" : "#d5c8df" });
    if (next) this.write(c, next, 62, 240, 12, { fill: "#d5c8df" });

    this.write(c, "النتيجة", 186, 124, 14, { fill: "#e4d6ee" });
    this.write(c, String(this.score), 186, 156, 40, { fill: "#fff" });
    this.write(c, "الأحسن", 186, 196, 14, { fill: "#e4d6ee" });
    this.write(c, String(this.best), 186, 224, 30, { fill: "#ffe08a" });
  }

  private paintMedal(c: CanvasRenderingContext2D, x: number, y: number, r: number, tier: number) {
    if (tier < 0) {
      c.save();
      c.setLineDash([5, 5]);
      c.lineWidth = 2;
      c.strokeStyle = "rgba(228,214,238,0.65)";
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.stroke();
      c.restore();
      this.write(c, "؟", x, y + 2, 30, { fill: "rgba(228,214,238,0.65)" });
      return;
    }
    const m = MEDALS[tier];
    c.save();
    c.fillStyle = "#d8402f";
    poly(c, [
      [x - r * 0.6, y - r * 0.3],
      [x - r * 0.15, y - r * 0.3],
      [x + r * 0.05, y - r * 1.3],
      [x - r * 0.45, y - r * 1.3],
    ]);
    c.fill();
    c.fillStyle = "#1f8a8a";
    poly(c, [
      [x + r * 0.6, y - r * 0.3],
      [x + r * 0.15, y - r * 0.3],
      [x - r * 0.05, y - r * 1.3],
      [x + r * 0.45, y - r * 1.3],
    ]);
    c.fill();
    c.shadowColor = m.c0;
    c.shadowBlur = 14;
    const g = c.createLinearGradient(x - r, y - r, x + r, y + r);
    g.addColorStop(0, m.c0);
    g.addColorStop(1, m.c1);
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.shadowBlur = 0;
    c.lineWidth = 2;
    c.strokeStyle = "rgba(255,255,255,0.7)";
    c.stroke();
    c.beginPath();
    c.arc(x, y, r * 0.74, 0, Math.PI * 2);
    c.strokeStyle = "rgba(60,20,40,0.35)";
    c.stroke();
    c.fillStyle = "rgba(255,255,255,0.92)";
    star8(c, x, y, r * 0.58, Math.PI / 8);
    c.fill();
    c.restore();
  }
}
