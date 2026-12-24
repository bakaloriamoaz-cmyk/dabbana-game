import type { Theme } from "../common";
import { createBerlinTheme } from "./berlin";
import { createBirdTheme } from "./bird";
import { createCairoTheme } from "./cairo";
import { createCartoonTheme } from "./cartoon";
import { createClassicTheme } from "./classic";
import { createHokageTheme } from "./hokage";
import { createMadridTheme } from "./madrid";
import { createMothTheme } from "./moth";
import { createPalestineTheme } from "./palestine";
import { createRetroTheme } from "./retro";

/** Order here = order in the style picker. The first one is the default. */
export function createThemes(): Theme[] {
  return [
    createClassicTheme(),
    createBirdTheme(),
    createPalestineTheme(),
    createCairoTheme(),
    createMothTheme(),
    createRetroTheme(),
    createHokageTheme(),
    createCartoonTheme(),
    createBerlinTheme(),
    createMadridTheme(),
  ];
}
