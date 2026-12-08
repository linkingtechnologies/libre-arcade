#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Turns the output folders of tools/oracle/run-game.sh into the committed evidence:
//   node tools/evidence-images.mjs <run-dir>... <evidence-dir>
// For each run folder <name>: <evidence-dir>/<name>/contact-sheet.png (every screenshot at quarter scale, 4x4 box
// filter, five per row, in file order), the gzipped trace, stdout and stderr, and manifest.json with the SHA-256 of
// every full-size BMP the game wrote and of its pixels alone (rgbSha256: rows from the top, R G B). Lossless
// full-size PNGs go to <evidence-dir>/local/<name>/, which is not committed (about 300 KB each, the paper texture
// does not compress); run-game.sh reproduces them bit for bit.

import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { gzipSync } from "node:zlib";
import { bmpToRgb, encodePng } from "./bmp-to-png.mjs";

function downscale({ width, height, rgb }, k) {
  const w = Math.floor(width / k), h = Math.floor(height / k);
  const out = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 3; c++) {
        let s = 0;
        for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) s += rgb[((y * k + dy) * width + x * k + dx) * 3 + c];
        out[(y * w + x) * 3 + c] = Math.round(s / (k * k));
      }
    }
  }
  return { width: w, height: h, rgb: out };
}

const args = process.argv.slice(2);
const dest = args.pop();
for (const run of args) {
  const name = basename(run);
  const out = join(dest, name);
  mkdirSync(out, { recursive: true });
  const bmps = readdirSync(run).filter((f) => f.endsWith(".bmp")).sort();
  const manifest = { run: name, screenshots: [] };
  const thumbs = [];
  for (const f of bmps) {
    const buf = readFileSync(join(run, f));
    const img = bmpToRgb(buf);
    manifest.screenshots.push({
      file: f, width: img.width, height: img.height, bytes: buf.length, sha256: createHash("sha256").update(buf).digest("hex"),
      rgbSha256: createHash("sha256").update(img.rgb).digest("hex"), // the pixels alone, as test/game-gl.test.mjs hashes them
    });
    mkdirSync(join(dest, "local", name), { recursive: true });
    writeFileSync(join(dest, "local", name, f.replace(/\.bmp$/, ".png")), encodePng(img));
    thumbs.push(downscale(img, 4));
  }
  writeFileSync(join(out, "trace.jsonl.gz"), gzipSync(readFileSync(join(run, "trace.jsonl"))));
  for (const f of ["stdout.txt", "stderr.txt"]) copyFileSync(join(run, f), join(out, f));
  writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest, null, 1) + "\n");
  if (thumbs.length) {
    const tw = thumbs[0].width, th = thumbs[0].height, cols = 5, rows = Math.ceil(thumbs.length / cols);
    const sheet = { width: tw * cols, height: th * rows, rgb: Buffer.alloc(tw * cols * th * rows * 3) };
    thumbs.forEach((t, i) => {
      const ox = (i % cols) * tw, oy = Math.floor(i / cols) * th;
      for (let y = 0; y < th; y++) t.rgb.copy(sheet.rgb, ((oy + y) * sheet.width + ox) * 3, y * tw * 3, (y + 1) * tw * 3);
    });
    writeFileSync(join(out, "contact-sheet.png"), encodePng(sheet));
  }
  console.log(`${name}: ${bmps.length} screenshots`);
}
