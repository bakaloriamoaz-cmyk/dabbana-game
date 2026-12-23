import type { Theme } from "../common";
import { createCairoTheme } from "./cairo";
import { createMothTheme } from "./moth";
import { createRetroTheme } from "./retro";
import { createShaabiTheme } from "./shaabi";
import { createStreetTheme } from "./street";

/** Order here = order in the style picker. The first one is the default. */
export function createThemes(): Theme[] {
  return [
    createStreetTheme(),
    createShaabiTheme(),
    createCairoTheme(),
    createMothTheme(),
    createRetroTheme(),
  ];
}
