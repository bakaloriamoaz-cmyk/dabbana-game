import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { drawText } from "./art";
import { FACES, fontFor, spell } from "./fonts";
import { fakeContext } from "./testCanvas";
import { createThemes } from "./themes";

const css = readFileSync(new URL("../fonts.css", import.meta.url), "utf8");
const config = readFileSync(new URL("../../vite.config.ts", import.meta.url), "utf8");

describe("fonts", () => {
  it("gives every style lettering of its own", () => {
    const families = createThemes().map((th) => FACES[th.id].family);
    expect(new Set(families).size).toBe(families.length);
  });

  it.each(Object.values(FACES).map((f) => [f.family, f] as const))("ships %s in the weight it is drawn in, with its license", (family, face) => {
    const rules = css.split("@font-face").filter((rule) => rule.includes(`font-family: "${family}";`));
    expect(rules).toHaveLength(2); // Arabic, and Latin with the digits
    for (const rule of rules) {
      expect(rule).toContain(`font-weight: ${face.weight};`);
      const [, name, file] = /url\("@fontsource\/([^/]+)\/(files\/[^"]+)"\)/.exec(rule)!;
      expect(readFileSync(new URL(`../../node_modules/@fontsource/${name}/${file}`, import.meta.url)).length).toBeGreaterThan(1000);
      expect(config).toContain(`"${name}"`);
    }
  });

  it("enlarges Arabic letters only, so numbers are the same size in every style", () => {
    expect(fontFor(FACES.cairo, "رمضان", 20)).toMatch(/^700 28px "Aref Ruqaa"/);
    expect(fontFor(FACES.cairo, "128", 20)).toMatch(/^700 20px "Aref Ruqaa"/);
  });

  it("writes small print plainly where the letters of a style would run together", () => {
    expect(fontFor(FACES.berlin, "أحسن نتيجة", 20)).toMatch(/^800 20px "Cairo"/);
    expect(fontFor(FACES.berlin, "سقوط", 60)).toMatch(/^400 90px "Blaka"/);
    expect(fontFor(FACES.berlin, "20", 20)).toMatch(/^800 20px "Cairo"/); // its zero passes for a D
  });

  it("never lets a zero pass for an eight", () => {
    expect(spell(FACES.retro, "أحسن نتيجة: 108")).toBe("أحسن نتيجة: 1O8");
    expect(spell(FACES.bird, "108")).toBe("108");
  });
});

describe("drawText", () => {
  /** A context whose letters all take the same room: 50 wide, `up` above the line and `down` below it. */
  const letters = (up: number, down: number) => {
    const { ctx, log } = fakeContext();
    ctx.measureText = () => ({ width: 50, actualBoundingBoxAscent: up, actualBoundingBoxDescent: down }) as TextMetrics;
    return { ctx, log };
  };

  it("puts the middle of the letters on the given point", () => {
    const { ctx, log } = letters(30, 10);
    drawText(ctx, FACES.bird, "طير", 100, 200, 20);
    expect(log.filter((l) => l.startsWith("fillText"))).toEqual(["fillText(طير,100,210)"]);
  });

  it("writes long text smaller instead of letting it out of its box", () => {
    const { ctx, log } = letters(10, 10);
    drawText(ctx, FACES.palestine, "128", 0, 0, 20, { max: 25 });
    expect(log.filter((l) => l.startsWith("font=")).at(-1)).toMatch(/^font=700 10px "Reem Kufi"/);
  });
});
