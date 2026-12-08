// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Picture comparison: runs a game script through public/src/game.mjs with the framebuffer renderer
// (public/src/render.mjs) and compares every "shot" frame, pixel by pixel, with the screenshot the original wrote for
// the same frame (tools/oracle/run-game.sh with CAPH_GL=1, i.e. the strict-IEEE OpenGL build on llvmpipe).
//   node tools/picture-compare.mjs <script.txt> <folder with the original's BMPs> [--diff <folder>] [--json]
// --diff writes, for every shot with differences, <name>-js.png (the port's frame) and <name>-diff.png (differing
// pixels in magenta over a dimmed copy of the original).

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { runScript } from "./game-core.mjs";
import { loadMaps } from "./game-replay.mjs";
import { bmpToRgb, encodePng } from "./bmp-to-png.mjs";
import { decodePng } from "../public/src/png.mjs";
import { GLRenderer } from "../public/src/render.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export async function loadImages(dir = join(ROOT, "public/img")) {
  const paper = await decodePng(readFileSync(join(dir, "paper.png")));
  const brush = await decodePng(readFileSync(join(dir, "brush.png")));
  return { paper, brush };
}

// Compares an RGBA framebuffer with an RGB picture. Returns the number of differing pixels, the largest channel
// difference, and the differing pixels' coordinates (up to `keep`).
export function comparePixels(fb, { width, height, rgb }, keep = 0) {
  let diff = 0;
  let max = 0;
  const where = [];
  for (let i = 0, n = width * height; i < n; i++) {
    const d = Math.max(Math.abs(fb[4 * i] - rgb[3 * i]), Math.abs(fb[4 * i + 1] - rgb[3 * i + 1]),
      Math.abs(fb[4 * i + 2] - rgb[3 * i + 2]));
    if (d) {
      diff++;
      if (d > max) max = d;
      if (where.length < keep) where.push([i % width, Math.floor(i / width), d]);
    }
  }
  return { pixels: width * height, diff, max, where };
}

export async function compareScript(scriptText, oracleDir, { images, maps, keep = 0, onShot, maxFrames } = {}) {
  images ??= await loadImages();
  maps ??= loadMaps();
  const renderer = new GLRenderer({ paper: images.paper, brush: images.brush });
  const results = [];
  runScript(scriptText, {
    ...maps,
    renderer,
    maxFrames,
    onFrame(frame, game, shots) {
      for (const shot of shots) {
        const file = join(oracleDir, shot);
        if (!existsSync(file)) {
          results.push({ shot, frame, missing: true });
          continue;
        }
        const orig = bmpToRgb(readFileSync(file));
        const r = comparePixels(renderer.fb, orig, keep);
        results.push({ shot, frame, ...r });
        onShot?.(shot, renderer.fb, orig, r);
      }
    },
  });
  return results;
}

function writeDiff(dir, shot, fb, orig) {
  const { width, height } = orig;
  const js = Buffer.alloc(width * height * 3);
  const d = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    js[3 * i] = fb[4 * i];
    js[3 * i + 1] = fb[4 * i + 1];
    js[3 * i + 2] = fb[4 * i + 2];
    const same = fb[4 * i] === orig.rgb[3 * i] && fb[4 * i + 1] === orig.rgb[3 * i + 1] && fb[4 * i + 2] === orig.rgb[3 * i + 2];
    if (same) for (let c = 0; c < 3; c++) d[3 * i + c] = 128 + (orig.rgb[3 * i + c] >> 2);
    else { d[3 * i] = 255; d[3 * i + 1] = 0; d[3 * i + 2] = 255; }
  }
  const base = basename(shot).replace(/\.bmp$/i, "");
  writeFileSync(join(dir, `${base}-js.png`), encodePng({ width, height, rgb: js }));
  writeFileSync(join(dir, `${base}-diff.png`), encodePng({ width, height, rgb: d }));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  const [script, oracleDir] = args;
  const di = args.indexOf("--diff");
  const diffDir = di >= 0 ? args[di + 1] : null;
  const json = args.includes("--json");
  if (diffDir) mkdirSync(diffDir, { recursive: true });
  const results = await compareScript(readFileSync(script, "utf8"), oracleDir, {
    keep: 8,
    onShot: diffDir ? (shot, fb, orig, r) => { if (r.diff) writeDiff(diffDir, shot, fb, orig); } : undefined,
  });
  let bad = 0;
  for (const r of results) {
    if (r.missing || r.diff) bad++;
    if (json) console.log(JSON.stringify(r));
    else if (r.missing) console.log(`${r.shot} (frame ${r.frame}): original missing`);
    else {
      console.log(`${r.shot} (frame ${r.frame}): ${r.diff} of ${r.pixels} pixels differ, max ${r.max}` +
        (r.where.length ? `  e.g. ${r.where.map(([x, y, d]) => `(${x},${y}):${d}`).join(" ")}` : ""));
    }
  }
  console.log(`${results.length - bad} of ${results.length} shots identical`);
  if (bad) process.exitCode = 1;
}
