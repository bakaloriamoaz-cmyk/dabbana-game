// Test helper: a fake 2D context that can record everything drawn on it.

// Picture-based themes load images; Node has none, so stand in one that is always ready.
globalThis.Image ??= class {
  complete = true;
  naturalWidth = 1;
  src = "";
} as unknown as typeof Image;

export function fakeContext(record = true) {
  const log: string[] = [];
  const state: Record<string | symbol, unknown> = {};
  const ctx = new Proxy(state, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return (...args: unknown[]) => {
        if (record) log.push(`${String(prop)}(${args.join(",")})`);
        if (prop === "measureText") return { width: 50 };
        if (String(prop).startsWith("create")) return { addColorStop: () => undefined };
        return undefined;
      };
    },
    set(target, prop, value) {
      target[prop] = value;
      if (record) log.push(`${String(prop)}=${String(value)}`);
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, log };
}
