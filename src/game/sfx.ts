import type { ThemeId } from "./common";
import { Kit, SOUNDS, type Cue, type Make } from "./sounds";

// Plays the effects of the current style. Everything is rendered to a small buffer once, off the main
// thread; after that a sound costs one buffer playback, which even a very slow computer can afford.

const MUTE_KEY = "dabbana-muted";
const RATE = 44100;
const VOLUME = 0.9; // room for two sounds at once
/** Most urgent first: the menu clicks, then the start of a run. */
const ORDER: Cue[] = ["click", "flap", "score", "hit", "fall", "thud", "level"];
const LATE_MS = 400; // a sound asked for before it was ready is only played if this fresh

export class Sfx {
  private ac: AudioContext | null = null;
  private out: GainNode | null = null;
  private sets = new Map<ThemeId, Map<Cue, AudioBuffer>>();
  private id: ThemeId | null = null;
  private waiting: { cue: Cue; at: number } | null = null;
  muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      /* ignore */
    }
  }

  /** Switch to the sounds of a style. */
  use(id: ThemeId) {
    this.id = id;
    this.waiting = null;
    void this.prepare(id);
  }

  /** Browsers only allow sound after a key press or a tap; call this from one. */
  unlock() {
    if (!this.ac) {
      const AC: typeof AudioContext | undefined =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ac = new AC();
      this.out = this.ac.createGain();
      this.out.gain.value = VOLUME;
      this.out.connect(this.ac.destination);
    }
    if (this.ac.state === "suspended") void this.ac.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0");
    } catch {
      /* ignore */
    }
    if (this.out) this.out.gain.value = this.muted ? 0 : VOLUME; // also cuts off what is still ringing
    if (!this.muted) this.play("click");
  }

  /** `speed` shifts the pitch a little; small random steps keep repeated sounds from feeling mechanical. */
  play(cue: Cue, speed = 1) {
    if (this.muted || !this.ac || !this.out || !this.id) return;
    const buffer = this.sets.get(this.id)?.get(cue);
    if (!buffer) {
      this.waiting = { cue, at: performance.now() };
      return;
    }
    const src = this.ac.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = speed;
    src.connect(this.out);
    src.start();
  }

  /** Stop for good. */
  close() {
    void this.ac?.close().catch(() => undefined);
    this.ac = this.out = null;
    this.id = null;
  }

  private async prepare(id: ThemeId) {
    if (this.sets.has(id) || typeof OfflineAudioContext === "undefined") return;
    const ready = new Map<Cue, AudioBuffer>();
    this.sets.set(id, ready);
    const set = SOUNDS[id];
    try {
      for (const cue of ORDER) {
        const [seconds, peak, make] = set[cue];
        ready.set(cue, await render(seconds, RATE, make, peak));
        if (this.id === id && this.waiting?.cue === cue) {
          const fresh = performance.now() - this.waiting.at < LATE_MS;
          this.waiting = null;
          if (fresh) this.play(cue);
        }
      }
    } catch {
      /* no sound is better than no game */
    }
  }
}

/** Render a recipe so that its loudest moment is `peak`. */
export async function render(seconds: number, rate: number, make: Make, peak: number) {
  const ac = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate);
  make(new Kit(ac, ac.destination));
  const buffer = await ac.startRendering();
  const data = buffer.getChannelData(0);
  let top = 0;
  for (const v of data) top = Math.max(top, Math.abs(v));
  if (top) for (let i = 0; i < data.length; i++) data[i] *= peak / top;
  return buffer;
}
