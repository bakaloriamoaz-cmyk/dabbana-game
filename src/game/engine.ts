import { Sfx } from "./sfx";
import { createThemes } from "./themes";
import { FONT, GROUND_Y, H, PILLAR_W, W, diamond, poly, rr, star8, type Theme, type View } from "./common";

export { W, H } from "./common";

// ───────────────────── الدبّانة الطيّارة – game engine ─────────────────────
// An original one-button flyer. The rules/physics live here; every look
// (shaabi caricature, Cairo sunset, glowing moth, retro 8-bit) is a theme.
// Everything is drawn procedurally on a canvas (no image/audio assets),
// so it runs completely offline.

const FLY_HOME_X = 104;
const FLY_R = 10;
const GRAVITY = 0.42;
const FLAP_V = -7.2;
const MAX_FALL = 10.5;
const SPACING = 205;
const STEP = 1000 / 60;
const THEME_KEY = "dabbana-theme";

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
interface Popup {
  text: string;
  x: number;
  y: number;
  life: number;
  rot: number;
}
interface TextOpts {
  fill?: string | CanvasGradient;
  stroke?: string;
  lw?: number;
  align?: CanvasTextAlign;
  glow?: string;
  alpha?: number;
}

const TENT_COLORS = ["#c8372d", "#e8b32f", "#1f8a8a", "#e8e0c8"];

const MEDALS: { name: string; at: number; c0: string; c1: string }[] = [
  { name: "برونزية", at: 10, c0: "#f6c08e", c1: "#b3622f" },
  { name: "فضية", at: 20, c0: "#ffffff", c1: "#8f9bb0" },
  { name: "ذهبية", at: 30, c0: "#fff0a0", c1: "#d9971a" },
  { name: "ملكية", at: 40, c0: "#d8c4ff", c1: "#7b4fd6" },
];

function circleHitsPoly(cx: number, cy: number, r: number, pts: number[][]): boolean {
  let inside = false;
  const n = pts.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > cy !== yj > cy && cx < ((xj - xi) * (cy - yi)) / (yj - yi) + xi) inside = !inside;
  }
  if (inside) return true;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [ax, ay] = pts[j];
    const [bx, by] = pts[i];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((cx - ax) * dx + (cy - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = ax + t * dx - cx;
    const py = ay + t * dy - cy;
    if (px * px + py * py < r * r) return true;
  }
  return false;
}

export class Game {
  private ctx: CanvasRenderingContext2D;
  private sfx = new Sfx();
  private raf = 0;
  private last = 0;
  private acc = 0;
  private px = 1;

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
  private popups: Popup[] = [];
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

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D not supported");
    this.ctx = ctx;
    this.view = { c: ctx, t: 0, bg: 0, flyX: this.flyX, flyY: this.flyY, vy: 0 };
    this.themes = createThemes();
    try {
      const saved = localStorage.getItem(THEME_KEY);
      const i = this.themes.findIndex((th) => th.id === saved);
      if (i >= 0) this.themeIdx = i;
    } catch {
      /* ignore */
    }
    for (const th of this.themes) {
      let b = 0;
      try {
        const raw = localStorage.getItem(`dabbana-best-${th.id}`) ?? (th.id === "cairo" ? localStorage.getItem("dabbana-best") : null);
        b = parseInt(raw || "0", 10) || 0;
      } catch {
        b = 0;
      }
      this.bests[th.id] = b;
    }
    this.sfx.profile = this.theme.sound;
  }

  private get theme(): Theme {
    return this.themes[this.themeIdx];
  }
  private get best(): number {
    return this.bests[this.theme.id] ?? 0;
  }

  /** Switch the visual style (index into the theme list). */
  setTheme(i: number) {
    const n = this.themes.length;
    this.themeIdx = ((i % n) + n) % n;
    this.sfx.profile = this.theme.sound;
    this.parts = [];
    try {
      localStorage.setItem(THEME_KEY, this.theme.id);
    } catch {
      /* ignore */
    }
  }
  private cycleTheme(dir: number) {
    this.setTheme(this.themeIdx + dir);
    this.sfx.click();
  }

  // ───────────── lifecycle ─────────────
  start() {
    this.last = 0;
    this.raf = requestAnimationFrame(this.loop);
  }
  destroy() {
    cancelAnimationFrame(this.raf);
  }
  resize(cssW: number, cssH: number) {
    const scale = Math.max(0.1, Math.min(cssW / W, cssH / H));
    const w = Math.floor(W * scale);
    const h = Math.floor(H * scale);
    const dpr = window.devicePixelRatio || 1;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.px = this.canvas.width / W;
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    if (!this.last) this.last = now;
    const dt = Math.min(100, now - this.last);
    this.last = now;
    this.acc += dt;
    while (this.acc >= STEP) {
      this.update();
      this.acc -= STEP;
    }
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
    switch (id) {
      case "play":
      case "retry":
        this.sfx.click();
        this.toReady();
        break;
      case "menu":
        this.sfx.click();
        this.toMenu();
        break;
      case "mute":
        this.sfx.toggleMute();
        break;
      case "pause":
      case "resume":
        this.sfx.click();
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
    this.score = 0;
    this.newBest = false;
    this.pillars = [];
    this.parts = [];
    this.popups = [];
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
  }
  private toReady() {
    this.resetRun();
    this.mode = "ready";
  }

  private flap() {
    switch (this.mode) {
      case "menu":
        this.sfx.click();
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
        if (this.overT > 20) {
          this.sfx.click();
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
    this.sfx.flap();
    for (let i = 0; i < 4; i++) {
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
  private speed() {
    return Math.min(3.6, 2.35 + this.score * 0.028);
  }
  private gapSize() {
    return Math.max(132, 158 - this.score * 0.9);
  }

  private update() {
    this.t++;
    if (this.shake > 0) this.shake = this.shake < 0.3 ? 0 : this.shake * 0.88;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - 0.06);
    if (this.pop > 0) this.pop = Math.max(0, this.pop - 0.06);
    if (this.mode === "paused") return;

    const scrolling = this.mode === "menu" || this.mode === "ready" || this.mode === "playing";
    const spd = this.mode === "playing" ? this.speed() : scrolling ? 1.8 : 0;
    this.bg += spd;

    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.x += p.vx - (this.mode === "playing" ? spd * 0.35 : 0);
      p.y += p.vy;
      p.vy += p.grav;
      if (--p.life <= 0) this.parts.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.y -= 0.55;
      if (--p.life <= 0) this.popups.splice(i, 1);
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

    if (this.t % 4 === 0) {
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
      const gap = this.gapSize();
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
        this.sfx.score();
        const cheers = this.theme.cheers;
        if (cheers.length && this.score % 3 === 0) {
          this.popups.push({
            text: cheers[Math.floor(Math.random() * cheers.length)],
            x: this.flyX + 36,
            y: this.flyY - 34,
            life: 60,
            rot: (Math.random() - 0.5) * 0.18,
          });
        }
        for (let k = 0; k < 7; k++) {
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
    this.sfx.hit();
    this.shake = 12;
    this.flash = 1;
    const colors = this.theme.death;
    for (let i = 0; i < 26; i++) {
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
      this.sfx.thud();
    } else {
      this.vy = -3;
      this.sfx.fall();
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
        this.sfx.thud();
      }
    } else if (++this.deadT > 16) {
      this.mode = "over";
      this.overT = 0;
    }
  }

  // ───────────── drawing helpers ─────────────
  private text(s: string, x: number, y: number, size: number, o: TextOpts = {}) {
    const c = this.ctx;
    c.save();
    c.font = `800 ${size}px ${FONT}`;
    c.textAlign = o.align ?? "center";
    c.textBaseline = "middle";
    c.globalAlpha = o.alpha ?? 1;
    c.lineJoin = "round";
    (c as unknown as { direction: string }).direction = "rtl";
    if (o.stroke) {
      c.lineWidth = o.lw ?? 6;
      c.strokeStyle = o.stroke;
      c.strokeText(s, x, y);
    }
    if (o.glow) {
      c.shadowColor = o.glow;
      c.shadowBlur = 16;
    }
    c.fillStyle = o.fill ?? "#fff";
    c.fillText(s, x, y);
    c.restore();
  }

  private button(id: BtnId, x: number, y: number, w: number, h: number, label: string, primary: boolean) {
    const c = this.ctx;
    this.buttons.push({ id, x, y, w, h });
    const hov = this.hover === id;
    const dy = hov ? -2 : 0;
    c.save();
    rr(c, x, y + 5, w, h, h / 2);
    c.fillStyle = "rgba(5,0,20,0.4)";
    c.fill();
    const g = c.createLinearGradient(0, y + dy, 0, y + dy + h);
    if (primary) {
      g.addColorStop(0, hov ? "#fff0b0" : "#ffe08a");
      g.addColorStop(1, hov ? "#ff9a6a" : "#ff8352");
    } else {
      g.addColorStop(0, hov ? "rgba(255,255,255,0.34)" : "rgba(255,255,255,0.22)");
      g.addColorStop(1, hov ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.08)");
    }
    rr(c, x, y + dy, w, h, h / 2);
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = primary ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.35)";
    c.stroke();
    c.restore();
    // shrink long (theme-specific) labels so they always fit inside the button
    let size = h * 0.46;
    c.font = `800 ${size}px ${FONT}`;
    const tw = c.measureText(label).width;
    if (tw > w - 26) size *= (w - 26) / tw;
    this.text(label, x + w / 2, y + h / 2 + dy + 2, size, { fill: primary ? "#4a1a2e" : "#fff" });
  }

  private roundBtn(id: BtnId, cx: number, cy: number, r: number) {
    const c = this.ctx;
    this.buttons.push({ id, x: cx - r, y: cy - r, w: r * 2, h: r * 2 });
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fillStyle = this.hover === id ? "rgba(255,255,255,0.3)" : "rgba(30,10,40,0.5)";
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = "rgba(255,255,255,0.45)";
    c.stroke();
  }

  private iconButton(id: BtnId, cx: number, cy: number, icon: "pause" | "play" | "sound" | "mute") {
    const c = this.ctx;
    this.roundBtn(id, cx, cy, 18);
    c.save();
    c.fillStyle = "#fff";
    c.strokeStyle = "#fff";
    c.lineWidth = 2;
    c.lineCap = "round";
    if (icon === "pause") {
      c.fillRect(cx - 6, cy - 7, 4.5, 14);
      c.fillRect(cx + 1.5, cy - 7, 4.5, 14);
    } else if (icon === "play") {
      c.beginPath();
      c.moveTo(cx - 5, cy - 8);
      c.lineTo(cx + 8, cy);
      c.lineTo(cx - 5, cy + 8);
      c.closePath();
      c.fill();
    } else {
      c.beginPath();
      c.moveTo(cx - 9, cy - 3.5);
      c.lineTo(cx - 5, cy - 3.5);
      c.lineTo(cx, cy - 8);
      c.lineTo(cx, cy + 8);
      c.lineTo(cx - 5, cy + 3.5);
      c.lineTo(cx - 9, cy + 3.5);
      c.closePath();
      c.fill();
      if (icon === "sound") {
        c.beginPath();
        c.arc(cx + 1, cy, 5, -0.9, 0.9);
        c.stroke();
        c.beginPath();
        c.arc(cx + 1, cy, 9, -0.9, 0.9);
        c.stroke();
      } else {
        c.beginPath();
        c.moveTo(cx + 4, cy - 4);
        c.lineTo(cx + 11, cy + 4);
        c.moveTo(cx + 11, cy - 4);
        c.lineTo(cx + 4, cy + 4);
        c.stroke();
      }
    }
    c.restore();
  }

  // ───────────── scene ─────────────
  private render() {
    const c = this.ctx;
    const v = this.view;
    v.t = this.t;
    v.bg = this.bg;
    v.flyX = this.flyX;
    v.flyY = this.flyY;
    v.vy = this.vy;
    c.setTransform(this.px, 0, 0, this.px, 0, 0);
    c.imageSmoothingEnabled = true;
    this.buttons = [];
    c.save();
    if (this.shake > 0) c.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    const th = this.theme;
    th.background(v);
    for (const p of this.pillars) th.pillar(v, p);
    th.ground(v);
    this.drawParticles();
    th.character(v, this.flyX, this.flyY, this.rot, this.phase, this.mode === "dying" || this.mode === "over");
    this.drawPopups();
    this.drawUI();
    c.restore();
    if (this.flash > 0) {
      c.fillStyle = `rgba(255,255,255,${this.flash * 0.65})`;
      c.fillRect(0, 0, W, H);
    }
  }

  private drawParticles() {
    const c = this.ctx;
    const th = this.theme;
    c.save();
    if (th.additive) c.globalCompositeOperation = "lighter";
    for (const p of this.parts) {
      const a = Math.max(0, p.life / p.max);
      const s = p.size * (0.4 + 0.6 * a);
      if (th.id === "retro") {
        c.fillStyle = `rgba(${p.color},${a})`;
        const q = Math.max(2, Math.round(s * 2 / 2) * 2);
        c.fillRect(Math.round(p.x / 2) * 2, Math.round(p.y / 2) * 2, q, q);
        continue;
      }
      if (th.additive) {
        c.fillStyle = `rgba(${p.color},${a * 0.25})`;
        c.beginPath();
        c.arc(p.x, p.y, s * 2.3, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = `rgba(${p.color},${a})`;
      c.beginPath();
      c.arc(p.x, p.y, s, 0, Math.PI * 2);
      c.fill();
      if (!th.additive) {
        c.lineWidth = 1.2;
        c.strokeStyle = `rgba(43,23,16,${a * 0.8})`;
        c.stroke();
      }
    }
    c.restore();
  }

  private drawPopups() {
    const c = this.ctx;
    const ui = this.theme.ui;
    for (const p of this.popups) {
      c.save();
      c.globalAlpha = Math.min(1, p.life / 14);
      c.font = `800 17px ${FONT}`;
      const w = c.measureText(p.text).width + 24;
      const x = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, p.x));
      c.translate(x, p.y);
      c.rotate(p.rot);
      c.fillStyle = "#fff";
      c.strokeStyle = ui.stroke;
      c.lineWidth = 3;
      c.lineJoin = "round";
      rr(c, -w / 2, -15, w, 29, 12);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(-12, 13);
      c.lineTo(-20, 24);
      c.lineTo(-2, 14);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = "#fff";
      c.fillRect(-11, 11, 10, 4);
      this.text(p.text, 0, 0, 17, { fill: ui.stroke });
      c.restore();
    }
  }

  // ───────────── UI ─────────────
  private drawUI() {
    const c = this.ctx;
    const ui = this.theme.ui;
    switch (this.mode) {
      case "menu":
        this.drawMenu();
        break;
      case "ready":
        this.text(this.theme.strings?.ready ?? "اتجهّز!", W / 2, 140, 46, { fill: ui.t0, stroke: ui.stroke, lw: 9, glow: ui.glow });
        this.text(this.theme.strings?.readyHint ?? "دوس مسافة أو اضغط عشان تطيّر", W / 2, 192, 17, { fill: "#fff", stroke: ui.stroke, lw: 5 });
        {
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
        }
        this.text("دوس", W / 2, 494, 18, { fill: "#fff", stroke: ui.stroke, lw: 5 });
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
      c.fillStyle = "rgba(25,8,35,0.62)";
      c.fillRect(-10, -10, W + 20, H + 20);
      this.text("وقفة", W / 2, 250, 56, { fill: ui.t0, stroke: ui.stroke, lw: 9, glow: ui.glow });
      this.button("resume", 100, 300, 160, 54, "كمّل", true);
      this.text("أو دوس P", W / 2, 380, 15, { fill: "#fff", alpha: 0.8 });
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
    const c = this.ctx;
    this.roundBtn(id, cx, cy, 17);
    c.fillStyle = "#fff";
    c.beginPath();
    c.moveTo(cx + dir * 6, cy);
    c.lineTo(cx - dir * 4, cy - 8);
    c.lineTo(cx - dir * 4, cy + 8);
    c.closePath();
    c.fill();
  }

  private drawPicker(y: number) {
    const c = this.ctx;
    const ui = this.theme.ui;
    this.buttons.push({ id: "themeNext", x: 74, y, w: 212, h: 36 });
    rr(c, 74, y, 212, 36, 18);
    c.fillStyle = this.hover === "themeNext" ? "rgba(255,255,255,0.22)" : "rgba(22,10,34,0.58)";
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = "rgba(255,255,255,0.4)";
    c.stroke();
    this.text(this.theme.label, W / 2, y + 19, 18, { fill: ui.t0 });
    // style dots
    for (let i = 0; i < this.themes.length; i++) {
      c.fillStyle = i === this.themeIdx ? ui.t0 : "rgba(255,255,255,0.35)";
      c.beginPath();
      c.arc(W / 2 + (i - (this.themes.length - 1) / 2) * 11, y + 31.5, 2, 0, Math.PI * 2);
      c.fill();
    }
    this.arrow("themePrev", 48, y + 18, -1);
    this.arrow("themeNext", W - 48, y + 18, 1);
  }

  private drawMenu() {
    const c = this.ctx;
    const th = this.theme;
    const ui = th.ui;
    const bob = Math.sin(this.t * 0.04) * 3;
    const tg = c.createLinearGradient(0, 80 + bob, 0, 230 + bob);
    tg.addColorStop(0, ui.t0);
    tg.addColorStop(1, ui.t1);
    const opts = { fill: tg, stroke: ui.stroke, lw: 13, glow: ui.glow };
    this.text(th.title[0], W / 2, 116 + bob, 68, opts);
    this.text(th.title[1], W / 2, 188 + bob, 68, opts);
    this.text(th.subtitle, W / 2, 238 + bob, 18, { fill: "#fff", stroke: ui.stroke, lw: 5 });
    c.fillStyle = ui.t0;
    star8(c, 34, 238 + bob, 8, this.t * 0.01);
    c.fill();
    star8(c, W - 34, 238 + bob, 8, -this.t * 0.01);
    c.fill();
    this.drawPicker(392);
    this.button("play", 90, 436, 180, 54, th.strings?.play ?? "يلّا بينا", true);
    this.text(`${th.strings?.best ?? "أحسن نتيجة"}: ${this.best}`, W / 2, 530, 20, { fill: ui.t0, stroke: ui.stroke, lw: 5 });
    rr(c, 34, GROUND_Y + 51, W - 68, 35, 14);
    c.fillStyle = "rgba(22,10,34,0.62)";
    c.fill();
    this.text("مسافة · ضغطة · لمسة = رفرفة", W / 2, GROUND_Y + 62, 13, { fill: "#fff3d8" });
    this.text("P وقفة   M صوت   F ملء الشاشة   T ستايل", W / 2, GROUND_Y + 78, 12, { fill: "#fff3d8" });
  }

  private drawOver() {
    const c = this.ctx;
    const ui = this.theme.ui;
    const k = Math.min(1, this.overT / 18);
    const ease = 1 - Math.pow(1 - k, 3);
    c.save();
    c.globalAlpha = Math.min(1, this.overT / 10);
    c.translate(0, (1 - ease) * 60);

    const px = 36;
    const py = 130;
    const pw = 288;
    const ph = 336;
    rr(c, px, py + 8, pw, ph, 24);
    c.fillStyle = "rgba(0,0,0,0.35)";
    c.fill();
    const pg = c.createLinearGradient(0, py, 0, py + ph);
    pg.addColorStop(0, ui.p0);
    pg.addColorStop(1, ui.p1);
    rr(c, px, py, pw, ph, 24);
    c.fillStyle = pg;
    c.fill();
    if (ui.band) {
      c.save();
      rr(c, px, py, pw, ph, 24);
      c.clip();
      c.fillStyle = "#1d2b4f";
      c.fillRect(px, py, pw, 18);
      for (let i = 0; i < pw / 18 + 1; i++) {
        c.fillStyle = TENT_COLORS[i % 3];
        diamond(c, px + 9 + i * 18, py + 9, 8);
        c.fill();
        c.fillStyle = "rgba(255,246,216,0.9)";
        diamond(c, px + 9 + i * 18, py + 9, 2.6);
        c.fill();
      }
      c.restore();
    }
    rr(c, px, py, pw, ph, 24);
    c.lineWidth = 3;
    c.strokeStyle = ui.border;
    c.stroke();

    const ot = this.overTitle || this.theme.overTitle;
    let osz = 28;
    c.font = `800 ${osz}px ${FONT}`;
    const ow = c.measureText(ot).width;
    if (ow > pw - 48) osz *= (pw - 48) / ow;
    this.text(ot, W / 2, py + 50, osz, { fill: ui.t0, glow: ui.glow });
    if (this.newBest) {
      rr(c, W / 2 - 76, py + 70, 152, 24, 12);
      c.fillStyle = "#ff7a4d";
      c.fill();
      this.text("★ رقم قياسي جديد ★", W / 2, py + 83, 13, { fill: "#fff" });
    }

    let tier = -1;
    for (let i = 0; i < MEDALS.length; i++) if (this.score >= MEDALS[i].at) tier = i;
    this.drawMedal(98, py + 166, 36, tier);
    this.text(tier >= 0 ? MEDALS[tier].name : "مفيش ميدالية", 98, py + 220, 14, {
      fill: tier >= 0 ? "#fff3c4" : "#b9a6c8",
    });
    if (tier < MEDALS.length - 1) {
      this.text(`الجاية: ${MEDALS[tier + 1].at}`, 98, py + 240, 12, { fill: "#b9a6c8" });
    }

    this.text("النتيجة", 222, py + 124, 14, { fill: "#d2bde0" });
    this.text(String(this.score), 222, py + 156, 40, { fill: "#fff" });
    this.text("الأحسن", 222, py + 196, 14, { fill: "#d2bde0" });
    this.text(String(this.best), 222, py + 224, 30, { fill: "#ffe08a" });

    this.button("retry", 52, py + 270, 142, 48, this.theme.strings?.retry ?? "من تاني", true);
    this.button("menu", 202, py + 270, 102, 48, this.theme.strings?.menu ?? "القائمة", false);
    c.restore();
  }

  private drawMedal(x: number, y: number, r: number, tier: number) {
    const c = this.ctx;
    if (tier < 0) {
      c.save();
      c.setLineDash([5, 5]);
      c.lineWidth = 2;
      c.strokeStyle = "rgba(210,189,224,0.6)";
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.stroke();
      c.restore();
      this.text("؟", x, y + 2, 30, { fill: "rgba(210,189,224,0.6)" });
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
