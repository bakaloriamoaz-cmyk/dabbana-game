import { readFileSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

/** Packages whose code or font files end up inside dist/index.html. */
const FONTS = ["cairo", "noto-kufi-arabic", "baloo-bhaijaan-2", "reem-kufi", "aref-ruqaa", "el-messiri", "handjet", "rakkas", "lalezar", "blaka", "changa"];
const BUNDLED = [...FONTS.map((name) => `@fontsource/${name}`), "react", "react-dom", "scheduler"];

/** The build is one self-contained file, so the licenses of what it bundles travel inside it. */
function bundledLicenses(): Plugin {
  return {
    name: "bundled-licenses",
    apply: "build",
    transformIndexHtml(html) {
      const text = BUNDLED.map((pkg) => {
        const license = readFileSync(new URL(`./node_modules/${pkg}/LICENSE`, import.meta.url), "utf8");
        return `===== ${pkg} =====\n\n${license.trim()}`;
      }).join("\n\n");
      if (/--!?>/.test(text)) throw new Error("A bundled license would close the HTML comment early.");
      return `${html.trimEnd()}\n<!--\nThird-party licenses\n\n${text}\n-->\n`;
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), bundledLicenses()],
  // Old Android phones run the game in the browser engine they came with.
  build: { target: ["chrome80", "firefox78", "safari14"] },
});
