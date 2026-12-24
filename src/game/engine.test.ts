import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Game, H, W } from "./engine";
import { fakeContext } from "./testCanvas";

const FRAME = 1000 / 60 + 0.001; // just over one simulation tick
const RETRY = [123, 424] as const; // centre of the "again" button on the result screen
const MENU = [253, 424] as const;

let frame: FrameRequestCallback;
let now: number;
let store: Map<string, string>;

function run(ticks: number) {
  for (let i = 0; i < ticks; i++) {
    now += FRAME;
    frame(now);
  }
}
function runUntil(game: Game, mode: Game["mode"], limit = 600) {
  for (let i = 0; i < limit && game.mode !== mode; i++) run(1);
  expect(game.mode).toBe(mode);
}
function newGame() {
  const { ctx } = fakeContext(false);
  const canvas = {
    getContext: () => ctx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }),
    style: {},
  } as unknown as HTMLCanvasElement;
  const game = new Game(canvas);
  game.start();
  run(1);
  return game;
}
/** Start a run and let the fly drop to the ground. */
function crash(game: Game) {
  game.key("Space", false); // menu -> ready
  game.key("Space", false); // ready -> playing
  runUntil(game, "over");
}

beforeEach(() => {
  now = 0;
  store = new Map();
  vi.stubGlobal("window", {});
  // something to keep the painted pictures on, as in a browser; without it every frame paints them all again
  vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => fakeContext(false).ctx }) });
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  });
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    frame = cb;
    return 1;
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("game flow", () => {
  it("goes menu -> ready -> playing -> over -> ready", () => {
    const game = newGame();
    expect(game.mode).toBe("menu");
    game.key("Space", false);
    expect(game.mode).toBe("ready");
    game.key("Space", false);
    expect(game.mode).toBe("playing");
    runUntil(game, "over");
    run(30);
    game.key("Space", false);
    expect(game.mode).toBe("ready");
  });

  it("pauses when the window loses focus and freezes the run", () => {
    const game = newGame();
    game.key("Space", false);
    game.key("Space", false);
    run(5);
    game.blur();
    expect(game.mode).toBe("paused");
    run(300);
    expect(game.mode).toBe("paused");
    game.key("KeyP", false);
    expect(game.mode).toBe("playing");
  });
});

describe("Back button of a phone", () => {
  it("pauses a run, then goes to the menu, then leaves the game", () => {
    const game = newGame();
    game.key("Space", false);
    game.key("Space", false);
    expect(game.mode).toBe("playing");
    expect(game.back()).toBe(true);
    expect(game.mode).toBe("paused");
    expect(game.back()).toBe(true);
    expect(game.mode).toBe("menu");
    expect(game.back()).toBe(false);
  });

  it("waits for a crash to end", () => {
    const game = newGame();
    game.key("Space", false);
    game.key("Space", false);
    runUntil(game, "dying");
    expect(game.back()).toBe(true);
    expect(game.mode).toBe("dying");
    runUntil(game, "over");
    game.back();
    expect(game.mode).toBe("menu");
  });
});

describe("result screen", () => {
  it.each([
    ["again", RETRY, "ready"],
    ["menu", MENU, "menu"],
  ] as const)("ignores a hurried tap on the %s button, then accepts it", (_name, [x, y], next) => {
    const game = newGame();
    crash(game);
    game.pointerDown(x, y);
    expect(game.mode).toBe("over");
    run(30);
    game.pointerDown(x, y);
    expect(game.mode).toBe(next);
  });
});

describe("saved data", () => {
  /** Steers through the gaps until `target` points, then crashes. */
  function score(game: Game, target: number) {
    const inside = game as unknown as { score: number; flyX: number; flyY: number; vy: number; pillars: { x: number; gapY: number }[] };
    game.key("Space", false);
    game.key("Space", false);
    for (let i = 0; i < 20_000 && inside.score < target && game.mode === "playing"; i++) {
      const next = inside.pillars.find((p) => p.x + 64 > inside.flyX - 14);
      if (inside.flyY + inside.vy > (next ? next.gapY + 28 : 300)) game.key("Space", false);
      run(1);
    }
    expect(inside.score).toBe(target);
    runUntil(game, "over");
  }

  it("keeps a separate best score per style and never lowers it", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5); // straight, repeatable course
    const game = newGame();
    score(game, 3);
    expect(store.get("dabbana-best-classic")).toBe("3");
    expect(store.has("dabbana-best-cairo")).toBe(false);

    const again = newGame();
    score(again, 1);
    expect(store.get("dabbana-best-classic")).toBe("3");
  });

  it("remembers the chosen style", () => {
    const game = newGame();
    game.key("ArrowRight", false);
    expect(store.get("flappy-style")).toBe("bird");
    newGame().key("ArrowRight", false);
    expect(store.get("flappy-style")).toBe("palestine");
  });

  it("starts even if storage is broken or blocked", () => {
    store.set("flappy-style", "no-such-style");
    store.set("dabbana-best-classic", "not a number");
    expect(newGame().mode).toBe("menu");
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    const game = newGame();
    crash(game);
    expect(game.mode).toBe("over");
  });
});
