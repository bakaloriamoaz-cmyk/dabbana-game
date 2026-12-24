import { mulberry, type ThemeId } from "./common";

// What each style sounds like: seven short effects, all made from oscillators and noise, and all
// taken from the world of the style (its character, its obstacles, its ground). There is no music.
// sfx.ts renders the effects once and plays the results.

export type Cue = "flap" | "score" | "level" | "hit" | "fall" | "thud" | "click";
export type Make = (k: Kit) => void;
/** Per effect: [seconds, loudness of the loudest moment 0…1, recipe]. */
export type SoundSet = Record<Cue, [number, number, Make]>;

/** Something that swings: [times per second, how far as a share of the whole]. */
type Swing = [number, number];
interface Tone {
  t?: number;
  d: number;
  f: number;
  /** Glide to this frequency. */
  to?: number;
  vol?: number;
  type?: OscillatorType;
  /** Seconds to fade in. */
  a?: number;
  /** Hold the volume and only fade at the end, instead of dying away from the start. */
  hold?: boolean;
  /** Wobble of the pitch. */
  vib?: Swing;
  /** Wobble of the volume. */
  trem?: Swing;
  /** Cut everything above this frequency. */
  low?: number;
}
interface Noise {
  t?: number;
  d: number;
  f: number;
  to?: number;
  vol?: number;
  type?: BiquadFilterType;
  q?: number;
  a?: number;
  trem?: Swing;
}

const SILENT = 0.0001;

/** Small instrument box on top of an audio context. */
export class Kit {
  private rnd = mulberry(77);
  private hiss: AudioBuffer | null = null;

  constructor(
    private ac: BaseAudioContext,
    private out: AudioNode,
  ) {}

  private lfo(at: number, d: number, rate: number, depth: number, to: AudioParam) {
    const osc = this.ac.createOscillator();
    const amount = this.ac.createGain();
    osc.frequency.value = rate;
    amount.gain.value = depth;
    osc.connect(amount).connect(to);
    osc.start(at);
    osc.stop(at + d);
  }
  /** Last stop of every sound, through the volume wobble if there is one. */
  private send(from: AudioNode, at: number, d: number, trem?: Swing) {
    if (!trem) return void from.connect(this.out);
    const gain = this.ac.createGain();
    gain.gain.value = 1 - trem[1] / 2;
    this.lfo(at, d, trem[0], trem[1] / 2, gain.gain);
    from.connect(gain).connect(this.out);
  }

  tone({ t: at = 0, d, f, to, vol = 1, type = "sine", a = 0.006, hold, vib, trem, low }: Tone) {
    const osc = this.ac.createOscillator();
    const gain = this.ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, at);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, at + d);
    if (vib) this.lfo(at, d, vib[0], vib[1] * f, osc.frequency);
    gain.gain.setValueAtTime(SILENT, at);
    gain.gain.exponentialRampToValueAtTime(vol, at + Math.min(a, d * 0.5));
    if (hold) gain.gain.setValueAtTime(vol, at + d * 0.7);
    gain.gain.exponentialRampToValueAtTime(SILENT, at + d);
    if (low) {
      const lp = this.ac.createBiquadFilter();
      lp.frequency.value = low;
      osc.connect(lp).connect(gain);
    } else osc.connect(gain);
    this.send(gain, at, d, trem);
    osc.start(at);
    osc.stop(at + d);
  }

  noise({ t: at = 0, d, f, to, vol = 1, type = "lowpass", q = 0.8, a = 0.003, trem }: Noise) {
    if (!this.hiss) {
      this.hiss = this.ac.createBuffer(1, this.ac.sampleRate, this.ac.sampleRate);
      const data = this.hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = this.rnd() * 2 - 1;
    }
    const src = this.ac.createBufferSource();
    const filter = this.ac.createBiquadFilter();
    const gain = this.ac.createGain();
    src.buffer = this.hiss;
    src.loop = true;
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(f, at);
    if (to) filter.frequency.exponentialRampToValueAtTime(to, at + d);
    gain.gain.setValueAtTime(SILENT, at);
    gain.gain.exponentialRampToValueAtTime(vol, at + Math.min(a, d * 0.6));
    gain.gain.exponentialRampToValueAtTime(SILENT, at + d);
    src.connect(filter).connect(gain);
    this.send(gain, at, d, trem);
    src.start(at);
    src.stop(at + d);
  }

  /** Struck metal, glass or wood: `parts` are its overtones, which do not line up like a string's. */
  bell({ t = 0, f, d = 0.8, vol = 1, parts = [1, 2.76, 5.4] }: { t?: number; f: number; d?: number; vol?: number; parts?: number[] }) {
    parts.forEach((p, i) => this.tone({ t, d: d / (1 + i * 0.7), f: f * p, vol: vol / (1 + i * 1.3), a: 0.002 }));
  }

  /** Dull bump of something landing. */
  thump(f: number, vol = 1, t = 0, d = 0.2) {
    this.tone({ t, d, f, to: f * 0.42, vol, a: 0.003 });
  }
}

const NOTES: Record<string, number> = { C: 0, "C#": 1, D: 2, Eb: 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, Bb: 10, B: 11 };
/** "A4" → 440 */
export function hz(name: string) {
  const m = /^([A-G][#b]?)(\d)$/.exec(name);
  if (!m || !(m[1] in NOTES)) throw new Error(`unknown note ${name}`);
  return 440 * 2 ** ((NOTES[m[1]] - 9) / 12 + (+m[2] - 4));
}
/** Calls `play(seconds, frequency)` for every note of a line. */
function line(notes: string, step: number, play: (t: number, f: number) => void) {
  notes.split(" ").forEach((n, i) => play(i * step, hz(n)));
}

// ───────────── the classic: a dry flap, a bright double ding, a slap and a slide ─────────────
const ding = (k: Kit, t: number, notes: [string, string], vol = 1) => {
  k.tone({ t, d: 0.09, f: hz(notes[0]), type: "triangle", vol, a: 0.003, hold: true });
  k.tone({ t: t + 0.08, d: 0.34, f: hz(notes[1]), type: "triangle", vol, a: 0.003 });
  k.tone({ t: t + 0.08, d: 0.2, f: hz(notes[1]) * 2, vol: vol * 0.25, a: 0.003 });
};
const classic: SoundSet = {
  flap: [0.12, 0.26, (k) => {
    k.noise({ d: 0.05, f: 700, to: 1700, type: "bandpass", q: 0.8, vol: 0.8, a: 0.012 });
    k.noise({ t: 0.04, d: 0.07, f: 1500, to: 520, type: "bandpass", q: 0.8, a: 0.01 });
  }],
  score: [0.44, 0.2, (k) => ding(k, 0, ["B5", "E6"])],
  level: [0.86, 0.2, (k) => {
    ding(k, 0, ["B5", "E6"], 0.8);
    ding(k, 0.2, ["E6", "G#6"], 0.9);
    ding(k, 0.4, ["G#6", "B6"]);
  }],
  hit: [0.2, 0.55, (k) => {
    k.noise({ d: 0.045, f: 1900, type: "bandpass", q: 0.6 });
    k.noise({ d: 0.16, f: 900, to: 240, vol: 0.8 });
    k.thump(230, 0.9, 0, 0.14);
  }],
  fall: [0.62, 0.15, (k) => {
    k.tone({ t: 0.1, d: 0.5, f: 1250, to: 210, type: "triangle", a: 0.02, hold: true });
    k.tone({ t: 0.1, d: 0.5, f: 1262, to: 214, vol: 0.5, a: 0.02, hold: true });
  }],
  thud: [0.16, 0.4, (k) => {
    k.thump(150, 1, 0, 0.13);
    k.noise({ d: 0.09, f: 620, vol: 0.6 });
  }],
  click: [0.2, 0.2, (k) => k.noise({ d: 0.19, f: 420, to: 2600, type: "bandpass", q: 1.1, a: 0.09 })], // a page swishes past
};

// ───────────── park of pipes: small wings, songbirds and hollow steel ─────────────
const chirp = (k: Kit, t: number, f: number, n: number, vol: number) => {
  for (let i = 0; i < n; i++) k.tone({ t: t + i * 0.085, d: 0.07, f: f * (1 + (i % 2) * 0.12), to: f * 1.35, vol, a: 0.012 });
};
const bird: SoundSet = {
  flap: [0.17, 0.27, (k) => {
    k.noise({ d: 0.15, f: 500, to: 1900, type: "bandpass", q: 0.9, a: 0.035 });
    k.tone({ d: 0.1, f: 420, to: 760, vol: 0.28, a: 0.02 });
  }],
  score: [0.42, 0.19, (k) => {
    k.bell({ f: 1568, d: 0.4, parts: [1, 3] });
    k.tone({ t: 0.06, d: 0.07, f: 2700, to: 3700, vol: 0.3, a: 0.015 }); // and a happy tweet
  }],
  level: [1, 0.19, (k) => {
    k.bell({ f: 1568, d: 0.4, vol: 0.6, parts: [1, 3] });
    chirp(k, 0.08, 2900, 4, 0.8);
    k.tone({ t: 0.46, d: 0.3, f: 3500, vib: [27, 0.07], trem: [27, 0.6], vol: 0.8, a: 0.03, hold: true }); // trill
    chirp(k, 0.78, 3300, 2, 0.8);
  }],
  hit: [0.6, 0.6, (k) => {
    k.noise({ d: 0.03, f: 2600, type: "bandpass", q: 0.7 });
    k.bell({ f: 316, d: 0.55, vol: 0.9, parts: [1, 2.76, 5.4, 8.93] }); // the pipe rings
    k.thump(170, 0.7);
    k.tone({ t: 0.04, d: 0.12, f: 1500, to: 700, vol: 0.3, type: "triangle" }); // squawk
  }],
  fall: [0.7, 0.13, (k) => k.tone({ t: 0.08, d: 0.6, f: 1500, to: 260, vib: [13, 0.03], hold: true, a: 0.03 })],
  thud: [0.24, 0.45, (k) => {
    k.thump(120);
    k.noise({ d: 0.2, f: 1200, vol: 0.7 }); // grass
  }],
  click: [0.08, 0.28, (k) => k.tone({ d: 0.07, f: 620, to: 1150, a: 0.004 })],
};

// ───────────── Palestine: a sunbird, stone columns with glazed tiles, olive wood and a zaghrouta ─────────────
/** The sunbird's thin, sharp call: "tsvit". */
const tsvit = (k: Kit, t: number, f: number, vol: number) => {
  k.tone({ t, d: 0.03, f: f * 1.3, to: f * 0.86, vol: vol * 0.7, a: 0.006, hold: true });
  k.tone({ t: t + 0.028, d: 0.05, f: f * 0.86, to: f * 1.22, vol, a: 0.008, hold: true });
};
const zaghrouta = (k: Kit, t: number, d: number, f: number, rate: number, vol: number) => {
  k.tone({ t, d, f, to: f * 1.07, type: "sawtooth", vib: [rate, 0.1], trem: [rate, 0.55], low: 3400, vol, a: 0.09, hold: true });
  k.tone({ t: t + d - 0.05, d: 0.2, f: f * 1.12, to: f * 1.36, type: "sawtooth", low: 3400, vol: vol * 0.8, a: 0.03 }); // and up at the end
};
const palestine: SoundSet = {
  flap: [0.19, 0.3, (k) => {
    k.noise({ d: 0.17, f: 900, to: 2300, type: "bandpass", q: 0.9, a: 0.02, trem: [38, 0.85] }); // the whirr of tiny, very fast wings
    k.tone({ d: 0.12, f: 460, to: 820, vol: 0.16, a: 0.02 });
  }],
  score: [0.36, 0.153, (k) => {
    tsvit(k, 0, 2700, 0.8); // tsvit-tsvit, and a quick little trill
    tsvit(k, 0.1, 2950, 0.9);
    k.tone({ t: 0.2, d: 0.14, f: 3350, to: 2900, vol: 0.8, vib: [31, 0.09], trem: [31, 0.55], a: 0.012, hold: true });
  }],
  level: [1.4, 0.35, (k) => {
    zaghrouta(k, 0, 1.05, 990, 11.4, 0.7); // three women, never quite together
    zaghrouta(k, 0.07, 1.08, 1170, 12.6, 0.6);
    zaghrouta(k, 0.15, 1, 1330, 13.7, 0.45);
  }],
  hit: [0.55, 0.6, (k) => {
    k.noise({ d: 0.07, f: 1700, to: 500, type: "bandpass", q: 0.8, vol: 2.6 }); // stone
    k.thump(165, 1);
    k.bell({ t: 0.004, f: 1180, d: 0.2, vol: 0.4, parts: [1, 2.1, 3.4] }); // a tile cracks…
    [0.12, 0.2, 0.31, 0.39].forEach((t, i) => k.bell({ t, f: 2300 - i * 210 + (i % 2) * 420, d: 0.09, vol: 0.2 - i * 0.035, parts: [1, 1.83] })); // …and its chips fall
  }],
  fall: [0.8, 0.185, (k) => {
    k.tone({ t: 0.06, d: 0.66, f: 1750, to: 380, vol: 0.75, vib: [9, 0.05], a: 0.04, hold: true });
    k.noise({ t: 0.06, d: 0.68, f: 2100, to: 700, type: "bandpass", q: 0.8, vol: 0.55, a: 0.05, trem: [27, 0.9] }); // wings whirring for nothing
    [2900, 2500, 2150].forEach((f, i) => tsvit(k, 0.1 + i * 0.18, f, 0.4 - i * 0.08));
  }],
  thud: [0.28, 0.45, (k) => {
    k.thump(125, 1, 0, 0.2);
    k.noise({ d: 0.05, f: 1900, to: 900, type: "bandpass", q: 1.4, vol: 0.8 }); // paving stone
  }],
  click: [0.07, 0.3, (k) => {
    k.bell({ f: 1340, d: 0.06, parts: [1, 1.92, 3.1] }); // two olive wood beads
    k.noise({ d: 0.012, f: 3000, type: "bandpass", vol: 0.4 });
  }],
};

// ───────────── Cairo at dusk: a sparrow, brass lanterns and the cannon that ends the fast ─────────────
const BRASS = [1, 1.5, 2.24, 3.1];
/** A sparrow's short "chirrup": quickly up, then down. */
const cheep = (k: Kit, t: number, f: number, vol: number) => {
  k.tone({ t, d: 0.045, f: f * 0.82, to: f * 1.12, type: "triangle", vol, a: 0.01, hold: true });
  k.tone({ t: t + 0.04, d: 0.06, f: f * 1.12, to: f * 0.7, type: "triangle", vol: vol * 0.9, a: 0.008 });
};
const cairo: SoundSet = {
  flap: [0.19, 0.35, (k) => {
    k.noise({ d: 0.09, f: 480, to: 1300, type: "bandpass", q: 0.8, a: 0.025 }); // two quick beats of small round wings
    k.noise({ t: 0.075, d: 0.1, f: 620, to: 1700, type: "bandpass", q: 0.8, vol: 0.7, a: 0.025 });
    k.tone({ d: 0.12, f: 300, to: 540, type: "triangle", vol: 0.2, a: 0.02 });
  }],
  score: [0.75, 0.26, (k) => {
    k.bell({ f: 1480, d: 0.6, parts: BRASS }); // a lantern swings against its hook
    k.bell({ t: 0.085, f: 1870, d: 0.6, vol: 0.55, parts: BRASS });
  }],
  level: [1.8, 0.6, (k) => {
    k.noise({ d: 0.95, f: 2600, to: 90, a: 0.002 }); // boom
    k.noise({ d: 0.16, f: 1300, to: 500, type: "bandpass", q: 0.6, vol: 1.6 });
    k.thump(96, 0.8, 0, 0.8);
    k.noise({ t: 0.36, d: 0.7, f: 800, to: 90, vol: 0.3, a: 0.03 }); // and back from the hills
    k.noise({ t: 0.8, d: 0.9, f: 480, to: 80, vol: 0.16, a: 0.05 });
    [1480, 1870, 1660].forEach((f, i) => k.bell({ t: 0.12 + i * 0.13, f, d: 0.7, vol: 0.13, parts: BRASS })); // every lantern shakes
  }],
  hit: [0.5, 0.6, (k) => {
    k.noise({ d: 0.1, f: 1800, to: 400, vol: 0.9 });
    k.thump(190, 1, 0, 0.24);
    [1250, 1730, 1520, 1990].forEach((f, i) => k.bell({ t: 0.03 + i * 0.06, f, d: 0.2, vol: 0.26, parts: BRASS })); // brass rattles
    cheep(k, 0.05, 3300, 0.3);
  }],
  fall: [0.78, 0.183, (k) => {
    [3300, 2850, 2400, 2000, 1650].forEach((f, i) => cheep(k, 0.05 + i * 0.125, f, 1 - i * 0.12)); // scolding all the way down
    k.noise({ t: 0.06, d: 0.66, f: 1300, to: 500, type: "bandpass", q: 0.8, vol: 0.5, a: 0.05, trem: [17, 0.9] }); // wings beating for nothing
  }],
  thud: [0.28, 0.45, (k) => {
    k.thump(128);
    k.noise({ d: 0.18, f: 1100, vol: 0.8, a: 0.01 }); // dust
    k.noise({ t: 0.08, d: 0.03, f: 1900, type: "bandpass", q: 2, vol: 0.2 });
  }],
  click: [0.14, 0.24, (k) => k.bell({ f: 2090, d: 0.13, parts: BRASS })],
};

// ───────────── crystal forest: glass, soft wings and falling glitter ─────────────
const GLASS = [1, 2.32, 4.25, 6.63];
const moth: SoundSet = {
  flap: [0.22, 0.24, (k) => {
    k.noise({ d: 0.2, f: 800, to: 2600, type: "bandpass", q: 0.6, a: 0.04, trem: [24, 0.85] }); // powdery flutter
    k.tone({ d: 0.18, f: 520, to: 700, vol: 0.25, a: 0.03 });
    k.tone({ t: 0.03, d: 0.17, f: 3150, vol: 0.06 });
  }],
  score: [0.95, 0.28, (k) => {
    for (const x of [1, 1.004]) k.bell({ f: 1319 * x, d: 0.9, vol: x > 1 ? 0.35 : 0.8, parts: GLASS }); // one crystal, singing
    [4300, 5200, 4750].forEach((f, i) => k.tone({ t: 0.05 + i * 0.05, d: 0.12, f, vol: 0.07 }));
  }],
  level: [1.6, 0.34, (k) => {
    // a breeze goes through all of them
    k.noise({ d: 1.1, f: 2200, to: 5200, type: "bandpass", q: 1.4, vol: 0.1, a: 0.5 });
    for (const [t, f] of [[0, 1319], [0.07, 1976], [0.15, 1661], [0.21, 2637], [0.33, 2217], [0.42, 1480], [0.55, 3322], [0.72, 1976]]) k.bell({ t, f, d: 0.85, parts: GLASS });
  }],
  hit: [0.6, 0.4, (k) => {
    k.noise({ d: 0.1, f: 5200, type: "highpass", vol: 0.8 });
    [2300, 3140, 3870, 4720, 2760].forEach((f, i) => k.bell({ t: 0.01 + i * 0.028, f, d: 0.4, vol: 0.5, parts: [1, 1.51] })); // splinters
    k.thump(150, 0.8);
  }],
  fall: [0.85, 0.2, (k) => {
    k.tone({ t: 0.06, d: 0.72, f: 2500, to: 430, trem: [16, 0.8], vol: 0.8, a: 0.04, hold: true }); // glitter
    [3900, 3100, 3500, 2500, 2100].forEach((f, i) => k.bell({ t: 0.1 + i * 0.12, f, d: 0.18, vol: 0.4, parts: [1, 2.32] }));
  }],
  thud: [0.3, 0.45, (k) => {
    k.thump(105, 1, 0, 0.22);
    k.noise({ d: 0.26, f: 800, vol: 0.9 }); // moss
  }],
  click: [0.2, 0.19, (k) => k.bell({ f: 1661, d: 0.18, parts: [1, 2.32] })],
};

// ───────────── arcade: square waves and an old console's noise channel ─────────────
const beep = (k: Kit, t: number, f: number, d: number, vol = 1, to?: number) => k.tone({ t, d, f, to, vol, type: "square", a: 0.002, hold: true });
const retro: SoundSet = {
  flap: [0.1, 0.09, (k) => beep(k, 0, 310, 0.09, 1, 690)],
  score: [0.24, 0.11, (k) => line("A5 E6", 0.06, (t, f) => beep(k, t, f, t ? 0.17 : 0.055))], // coin
  level: [0.66, 0.12, (k) => {
    for (let i = 0; i < 14; i++) beep(k, i * 0.044, 262 * 1.122 ** i * (i % 2 ? 1.5 : 1), i > 12 ? 0.08 : 0.04); // power-up
  }],
  hit: [0.34, 0.42, (k) => {
    for (let i = 0; i < 6; i++) k.noise({ t: i * 0.05, d: 0.05, f: 3400 / (i + 1), type: "bandpass", q: 0.8, vol: 1 - i * 0.13 });
    beep(k, 0, 190, 0.26, 0.5, 42);
  }],
  fall: [0.56, 0.13, (k) => {
    for (let i = 0; i < 9; i++) beep(k, i * 0.06, 880 * 0.8 ** i, 0.055);
  }],
  thud: [0.12, 0.2, (k) => {
    k.noise({ d: 0.1, f: 700, vol: 0.6 });
    beep(k, 0, 98, 0.1, 0.8, 49);
  }],
  click: [0.07, 0.08, (k) => beep(k, 0, 880, 0.05)],
};

// ───────────── ninja village: fire, blades, smoke and wood ─────────────
const STEEL = [1, 1.41, 1.85, 2.6];
const hokage: SoundSet = {
  flap: [0.26, 0.25, (k) => {
    k.noise({ d: 0.24, f: 320, to: 1500, type: "bandpass", q: 0.6, a: 0.05 });
    k.noise({ d: 0.2, f: 180, vol: 0.9, a: 0.03 });
    [0.05, 0.09, 0.15].forEach((t) => k.noise({ t, d: 0.02, f: 3600, type: "bandpass", vol: 0.16 })); // sparks
  }],
  score: [0.6, 0.35, (k) => {
    k.noise({ d: 0.2, f: 2400, to: 5200, type: "bandpass", q: 1.2, vol: 0.9, a: 0.03, trem: [36, 0.9] }); // a spinning star…
    k.bell({ t: 0.13, f: 2960, d: 0.45, vol: 0.8, parts: STEEL }); // …sticks
    k.thump(420, 0.4, 0.13, 0.05);
  }],
  level: [1.3, 0.38, (k) => {
    k.noise({ d: 0.36, f: 1700, to: 6800, type: "bandpass", q: 3, vol: 1, a: 0.16 }); // a sword leaves its sheath
    k.bell({ t: 0.3, f: 2350, d: 0.95, vol: 0.55, parts: STEEL });
    k.bell({ t: 0.3, f: 2358, d: 0.95, vol: 0.35, parts: STEEL });
    k.noise({ t: 0.34, d: 0.6, f: 1500, to: 220, vol: 0.5, a: 0.02 }); // smoke
    k.thump(92, 1, 0.32, 0.45);
  }],
  hit: [0.7, 0.6, (k) => {
    k.noise({ d: 0.05, f: 1900, type: "bandpass", q: 1, vol: 1.8 }); // concrete
    k.thump(240, 1);
    k.noise({ t: 0.05, d: 0.58, f: 2600, to: 260, vol: 1, a: 0.02 }); // poof
  }],
  fall: [0.75, 0.32, (k) => {
    k.noise({ t: 0.05, d: 0.68, f: 2600, to: 300, type: "bandpass", q: 5, vol: 1, a: 0.2 }); // wind in the ears
    k.tone({ t: 0.05, d: 0.62, f: 640, to: 170, vol: 0.22, a: 0.1, hold: true });
  }],
  thud: [0.4, 0.45, (k) => {
    k.thump(96, 1, 0, 0.3);
    k.bell({ f: 196, d: 0.2, vol: 0.8, parts: [1, 2.1, 3.7] }); // only a log is left
    k.noise({ d: 0.05, f: 900, vol: 0.5 });
  }],
  click: [0.2, 0.3, (k) => {
    k.tone({ d: 0.05, f: 1250, to: 1050, a: 0.001 }); // bamboo on stone
    k.tone({ d: 0.09, f: 780, vol: 0.5, a: 0.001 });
  }],
};

// ───────────── the street: horns, a bicycle bell, tin signs, tins and tea glasses ─────────────
const horn = (k: Kit, t: number, d: number, vol: number, f = 415) => {
  for (const x of [1, 1.26]) k.tone({ t, d, f: f * x, to: f * x * 0.985, type: "sawtooth", vol, a: 0.01, hold: true, low: 2600 });
};
const cartoon: SoundSet = {
  flap: [0.17, 0.34, (k) => {
    k.tone({ d: 0.15, f: 210, to: 300, type: "square", vib: [38, 0.2], low: 1700, a: 0.01 });
    k.tone({ t: 0.02, d: 0.1, f: 520, to: 940, vol: 0.4 }); // comic "bwip"
  }],
  score: [0.65, 0.31, (k) => {
    for (let i = 0; i < 8; i++) k.bell({ t: i * 0.038, f: i % 2 ? 2390 : 2250, d: i > 6 ? 0.36 : 0.11, vol: 0.8, parts: [1, 1.53, 2.74] }); // bicycle bell
  }],
  level: [1, 0.5, (k) => {
    horn(k, 0, 0.11, 0.8); // the tuk-tuk…
    horn(k, 0.16, 0.11, 0.8);
    horn(k, 0.33, 0.4, 0.8);
    horn(k, 0.56, 0.38, 0.5, 311); // …and a bus that answers
  }],
  hit: [0.68, 0.6, (k) => {
    k.noise({ d: 0.06, f: 3000, to: 900, type: "bandpass", q: 0.6 });
    k.bell({ f: 392, d: 0.38, vol: 0.7, parts: [1, 1.73, 2.51, 3.9] }); // a rusty old pipe
    k.thump(180, 0.7, 0, 0.12);
    k.tone({ t: 0.12, d: 0.52, f: 190, to: 260, vib: [17, 0.35], vol: 0.4, type: "triangle", a: 0.005 }); // spring
  }],
  fall: [0.72, 0.16, (k) => k.tone({ t: 0.1, d: 0.6, f: 1250, to: 210, type: "triangle", hold: true, a: 0.02 })], // slide whistle
  thud: [0.48, 0.45, (k) => {
    k.noise({ d: 0.08, f: 1500, vol: 0.7 });
    k.thump(140);
    [1150, 980, 1240, 1060].forEach((f, i) => k.bell({ t: 0.07 + i * (0.07 + i * 0.01), f, d: 0.09, vol: 0.24 - i * 0.04, parts: [1, 1.62, 2.4] })); // a tin rolls away
  }],
  click: [0.2, 0.21, (k) => k.bell({ f: 2900, d: 0.18, parts: [1, 1.62, 2.9] })], // spoon on a tea glass
};

// ───────────── Berlin 1945: a piston engine, the radio, the siren and falling bombs ─────────────
const boom = (k: Kit, t: number, vol: number, d = 0.8) => {
  k.noise({ t, d, f: 2600, to: 90, vol, q: 0.5, a: 0.004 });
  k.thump(96, vol, t, d * 0.6);
};
/** Air-raid siren: rises slowly and sinks again. */
const siren = (k: Kit, t: number, f: number, vol: number) => {
  k.tone({ t, d: 0.72, f: f * 0.55, to: f, type: "sawtooth", low: 1500, vol, a: 0.2, hold: true });
  k.tone({ t: t + 0.66, d: 0.7, f, to: f * 0.6, type: "sawtooth", low: 1500, vol, a: 0.04 });
};
const berlin: SoundSet = {
  flap: [0.24, 0.4, (k) => {
    k.tone({ d: 0.22, f: 165, to: 262, type: "sawtooth", trem: [46, 0.75], low: 2400, a: 0.02 }); // a burst of throttle
    k.noise({ d: 0.2, f: 700, to: 1500, type: "bandpass", q: 0.8, vol: 0.8, a: 0.02, trem: [46, 0.8] });
  }],
  score: [0.3, 0.15, (k) => {
    [[0, 0.05], [0.09, 0.05], [0.18, 0.11]].forEach(([t, d]) => k.tone({ t, d, f: 880, hold: true, a: 0.004 })); // Morse: dot dot dash
  }],
  level: [1.4, 0.42, (k) => {
    siren(k, 0, 520, 0.8);
    siren(k, 0.02, 437, 0.6);
  }],
  hit: [0.95, 0.6, (k) => {
    boom(k, 0, 1);
    [0.16, 0.24, 0.35].forEach((t, i) => k.bell({ t, f: 520 + i * 170, d: 0.14, vol: 0.14, parts: [1, 1.7, 2.9] })); // splinters
  }],
  fall: [0.95, 0.195, (k) => {
    k.tone({ t: 0.05, d: 0.86, f: 1650, to: 420, vol: 0.8, a: 0.08, hold: true }); // the whistle of a dive
    k.tone({ t: 0.05, d: 0.86, f: 210, to: 95, type: "sawtooth", low: 700, vol: 0.5, a: 0.06, trem: [31, 0.7], hold: true });
  }],
  thud: [0.9, 0.5, (k) => {
    boom(k, 0, 0.9, 0.6);
    [0.2, 0.33, 0.42, 0.55, 0.68].forEach((t, i) => k.noise({ t, d: 0.05, f: 1500 - i * 170, type: "bandpass", q: 2.4, vol: 0.32 - i * 0.05 })); // bricks come down
  }],
  click: [0.05, 0.3, (k) => {
    k.noise({ d: 0.014, f: 3400, type: "bandpass", q: 1.2 }); // a telegraph key
    k.bell({ t: 0.004, f: 1900, d: 0.04, vol: 0.5, parts: [1, 2.3] });
  }],
};

// ───────────── a night at the Bernabéu: leather, a goal post, a referee and eighty thousand people ─────────────
/** Many people at once: breathy noise around the vowel they shout, never quite even. */
const crowd = (k: Kit, t: number, d: number, f: number, to: number, vol: number, a: number) => {
  k.noise({ t, d, f, to, type: "bandpass", q: 1.6, vol, a, trem: [7.3, 0.35] });
  k.noise({ t, d, f: f * 2.3, to: to * 2.2, type: "bandpass", q: 2.2, vol: vol * 0.55, a: a * 1.3, trem: [11.7, 0.4] });
};
/** The pea in the referee's whistle makes it rattle. */
const whistle = (k: Kit, t: number, d: number, vol: number) => {
  k.tone({ t, d, f: 2850, vol, a: 0.012, hold: true, vib: [34, 0.035], trem: [34, 0.7] });
  k.tone({ t, d, f: 3010, vol: vol * 0.6, a: 0.012, hold: true, vib: [34, 0.035], trem: [34, 0.7] });
};
const madrid: SoundSet = {
  flap: [0.19, 0.6, (k) => {
    k.thump(210, 1, 0, 0.17); // boot on ball
    k.noise({ d: 0.05, f: 1500, to: 600, type: "bandpass", q: 0.9, vol: 0.9 });
  }],
  score: [0.5, 0.33, (k) => {
    k.noise({ d: 0.17, f: 2600, to: 5200, type: "bandpass", q: 0.8, vol: 0.7, a: 0.03 }); // the net
    crowd(k, 0.05, 0.42, 820, 700, 1.9, 0.07); // "hey!"
  }],
  level: [1.9, 0.42, (k) => {
    crowd(k, 0, 1.85, 640, 860, 2.2, 0.22); // goal!
    crowd(k, 0.12, 1.5, 1050, 900, 1.2, 0.3);
    for (const f of [349, 440]) k.tone({ t: 0.16, d: 0.62, f, type: "sawtooth", low: 2300, vol: 0.34, a: 0.03, hold: true }); // somebody's air horn
  }],
  hit: [0.85, 0.44, (k) => {
    k.noise({ d: 0.03, f: 2300, type: "bandpass", q: 0.8 });
    k.bell({ f: 262, d: 0.8, vol: 1, parts: [1, 2.62, 5.1, 8.3] }); // off the post
    k.thump(150, 0.8);
  }],
  fall: [1, 0.47, (k) => {
    crowd(k, 0, 0.95, 620, 330, 2, 0.1); // "ooooh…"
    [233, 196, 277].forEach((f, i) => k.tone({ t: 0.02 * i, d: 0.9, f, to: f * 0.72, type: "sawtooth", low: 620, vol: 0.3, a: 0.12, vib: [5 + i, 0.012], hold: true }));
  }],
  thud: [0.75, 0.42, (k) => {
    k.thump(112, 1);
    k.noise({ d: 0.16, f: 900, vol: 0.7 }); // turf
    whistle(k, 0.2, 0.13, 0.15); // and it is over
    whistle(k, 0.38, 0.34, 0.15);
  }],
  click: [0.09, 0.13, (k) => whistle(k, 0, 0.085, 1)],
};

/** One set per style; the compiler complains when a new style has none. */
export const SOUNDS: Record<ThemeId, SoundSet> = { classic, bird, palestine, cairo, moth, retro, hokage, cartoon, berlin, madrid };
