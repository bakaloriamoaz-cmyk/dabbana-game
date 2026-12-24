import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ThemeId } from "./common";
import { Sfx } from "./sfx";
import { Kit, SOUNDS, hz } from "./sounds";
import "./testCanvas"; // gives Node the picture type the styles need
import { createThemes } from "./themes";

const RATE = 8000;

/** Stands in for the browser's audio: notes down what was asked for instead of making sound. */
class FakeAudio {
  static live: FakeAudio[] = [];
  sampleRate: number;
  currentTime = 0;
  state = "running";
  destination = {};
  log: string[] = [];
  starts: number[] = [];
  stops: number[] = [];
  constructor(_channels?: number, _length?: number, rate = RATE) {
    this.sampleRate = rate;
    FakeAudio.live.push(this);
  }
  private param(name: string) {
    const note = (what: string) => (v: number, t = 0) => {
      if (what === "ramp" && !(v > 0)) throw new RangeError(`${name} cannot ramp to ${v}`); // as browsers do
      if (!Number.isFinite(v) || !Number.isFinite(t)) throw new TypeError(`${name} got ${v} at ${t}`);
      this.log.push(`${name} ${what} ${v.toFixed(3)} ${t.toFixed(3)}`);
    };
    return { value: 1, setValueAtTime: note("set"), exponentialRampToValueAtTime: note("ramp"), setTargetAtTime: note("target") };
  }
  private node(kind: string) {
    const node = {
      connect: <T>(to: T) => to,
      type: "",
      buffer: null as { duration: number } | null,
      loop: false,
      frequency: this.param(`${kind}.frequency`),
      gain: this.param(`${kind}.gain`),
      Q: this.param(`${kind}.Q`),
      playbackRate: this.param(`${kind}.rate`),
      start: (t = 0) => {
        this.starts.push(t);
        if (kind === "source" && !node.loop && node.buffer) this.stops.push(t + node.buffer.duration);
      },
      stop: (t = 0) => void this.stops.push(t),
    };
    return node;
  }
  createOscillator = () => this.node("osc");
  createGain = () => this.node("gain");
  createBiquadFilter = () => this.node("filter");
  createBufferSource = () => this.node("source");
  createBuffer = (_: number, n: number, rate: number) => {
    const data = new Float32Array(n);
    return { duration: n / rate, length: n, getChannelData: () => data };
  };
  startRendering = () => Promise.resolve(this.createBuffer(1, 8, this.sampleRate));
  resume = () => Promise.resolve();
  close = () => Promise.resolve();
}
const kit = () => {
  const ac = new FakeAudio();
  return { ac, k: new Kit(ac as unknown as BaseAudioContext, ac.destination as AudioNode) };
};

beforeEach(() => {
  FakeAudio.live = [];
});

describe("note names", () => {
  it("map to concert pitch", () => {
    expect(hz("A4")).toBe(440);
    expect(hz("A5")).toBe(880);
    expect(hz("C4")).toBeCloseTo(261.63, 2);
    expect(() => hz("H4")).toThrow();
  });
});

describe.each(Object.entries(SOUNDS))("%s sounds", (_id, set) => {
  it("end within their length, so nothing is cut off", () => {
    for (const [seconds, peak, make] of Object.values(set)) {
      const { ac, k } = kit();
      make(k);
      expect(ac.starts.length).toBeGreaterThan(0);
      expect(Math.max(...ac.stops)).toBeLessThanOrEqual(seconds + 0.02);
      expect(peak).toBeGreaterThan(0);
      expect(peak).toBeLessThanOrEqual(0.6); // two may play at once
    }
  });
});

it("no two styles share a sound", () => {
  const seen = new Map<string, string>();
  for (const [id, set] of Object.entries(SOUNDS)) {
    for (const [name, [, , make]] of Object.entries(set)) {
      const { ac, k } = kit();
      make(k);
      const print = ac.log.join("|");
      expect(seen.get(print), `${id} ${name}`).toBeUndefined();
      seen.set(print, `${id} ${name}`);
    }
  }
});

describe("Sfx", () => {
  let store: Map<string, string>;
  beforeEach(() => {
    store = new Map();
    vi.stubGlobal("OfflineAudioContext", FakeAudio);
    vi.stubGlobal("window", { AudioContext: FakeAudio });
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  });
  afterEach(() => vi.unstubAllGlobals());

  const settle = () => new Promise((done) => setTimeout(done, 0));
  /** A player that is ready, and the audio that notes down every sound it starts. */
  async function ready(id: ThemeId) {
    const sfx = new Sfx();
    sfx.use(id);
    await settle();
    const before = FakeAudio.live.length;
    sfx.unlock();
    const ac = FakeAudio.live[before];
    return { sfx, ac };
  }

  it("covers every style in the menu", () => {
    expect(Object.keys(SOUNDS).sort()).toEqual(createThemes().map((th) => th.id).sort());
  });

  it("stays silent until the player does something", () => {
    const sfx = new Sfx();
    sfx.use("bird");
    expect(() => sfx.play("flap")).not.toThrow();
  });

  it("only makes a sound when the game asks for one: there is no music", async () => {
    const { sfx, ac } = await ready("bird");
    expect(ac.starts.length).toBe(0);
    sfx.play("flap");
    expect(ac.starts.length).toBe(1);
    sfx.use("retro");
    await settle();
    expect(ac.starts.length).toBe(1);
    sfx.play("flap");
    expect(ac.starts.length).toBe(2);
  });

  it("plays a sound that was asked for just before it was ready", async () => {
    const { sfx, ac } = await ready("bird");
    sfx.use("cartoon");
    sfx.play("click");
    expect(ac.starts.length).toBe(0);
    await settle();
    expect(ac.starts.length).toBe(1);
  });

  it("mutes everything and remembers it", async () => {
    const { sfx, ac } = await ready("cairo");
    sfx.toggleMute();
    sfx.play("flap");
    expect(ac.starts.length).toBe(0);
    expect(new Sfx().muted).toBe(true);
    sfx.toggleMute(); // answers with a click
    expect(ac.starts.length).toBe(1);
  });
});
