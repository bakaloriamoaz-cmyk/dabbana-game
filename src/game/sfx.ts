// Tiny synthesized sound effects (WebAudio) – no external files, works fully offline.

const MUTE_KEY = "dabbana-muted";

export class Sfx {
  private ac: AudioContext | null = null;
  muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      /* ignore */
    }
  }

  unlock() {
    if (!this.ac) {
      const AC: typeof AudioContext | undefined =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ac = new AC();
    }
    if (this.ac && this.ac.state === "suspended") void this.ac.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0");
    } catch {
      /* ignore */
    }
    if (!this.muted) this.click();
  }

  private tone(f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0) {
    if (this.muted || !this.ac) return;
    const ac = this.ac;
    const t = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private noise(dur: number, vol: number, delay = 0) {
    if (this.muted || !this.ac) return;
    const ac = this.ac;
    const t = ac.currentTime + delay;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t);
  }

  /** Sound flavour follows the visual theme. */
  profile: "buzz" | "soft" | "chip" = "buzz";

  flap() {
    if (this.profile === "chip") this.tone(520, 820, 0.08, "square", 0.07);
    else if (this.profile === "soft") this.tone(340, 640, 0.11, "triangle", 0.13);
    else {
      // short fly-like buzz
      this.tone(150, 235, 0.13, "sawtooth", 0.06);
      this.tone(300, 430, 0.1, "square", 0.025);
    }
  }
  score() {
    if (this.profile === "chip") {
      this.tone(988, 988, 0.07, "square", 0.08);
      this.tone(1319, 1319, 0.15, "square", 0.08, 0.07);
    } else if (this.profile === "soft") {
      this.tone(880, 880, 0.09, "sine", 0.14);
      this.tone(1320, 1320, 0.16, "sine", 0.14, 0.08);
    } else {
      // little ascending run in the Hijaz maqam (F – G# – A)
      this.tone(698, 698, 0.09, "triangle", 0.15);
      this.tone(831, 831, 0.09, "triangle", 0.15, 0.08);
      this.tone(880, 880, 0.18, "triangle", 0.15, 0.16);
    }
  }
  hit() {
    if (this.profile === "chip") {
      this.noise(0.2, 0.25);
      this.tone(160, 40, 0.28, "square", 0.1);
    } else {
      this.noise(0.28, 0.35);
      this.tone(200, 55, 0.3, "sawtooth", 0.16);
    }
  }
  // dizzy falling sound
  fall() {
    if (this.profile === "chip") this.tone(600, 80, 0.5, "square", 0.05, 0.1);
    else this.tone(520, 110, 0.6, "sawtooth", 0.045, 0.1);
  }
  thud() {
    this.tone(110, 45, 0.16, "sine", 0.22);
  }
  click() {
    this.tone(520, 720, 0.06, "triangle", 0.1);
  }
}
