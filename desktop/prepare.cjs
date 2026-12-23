// Copies the Vite build (../dist) into ./game so Electron can package it.
const fs = require("fs");
const path = require("path");

const src = path.join(__dirname, "..", "dist");
const dest = path.join(__dirname, "game");

if (!fs.existsSync(path.join(src, "index.html"))) {
  console.error("dist/index.html not found. Run `npm run build` in the project root first.");
  process.exit(1);
}

fs.rmSync(dest, { recursive: true, force: true });
fs.cpSync(src, dest, { recursive: true });
console.log("Game copied to desktop/game");
