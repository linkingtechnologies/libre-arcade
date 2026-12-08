// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The game (public/src/game.mjs) and its renderer (public/src/render.mjs) against the original game in its default
// OpenGL build, strict IEEE, drawn by Mesa's llvmpipe (tools/oracle/build-game-gl.sh, run-game.sh with CAPH_GL=1).
// For each game script of tools/oracle/game-scripts/, the evidence in evidence/game-gl/<script>/ holds the original's
// per-frame trace and the SHA-256 of every screenshot's pixels. The port must give the same trace line on every frame
// and the same pixels on every screenshot: identical, no tolerance.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { runScript } from "../tools/game-core.mjs";
import { loadMaps, summaryOf } from "../tools/game-replay.mjs";
import { loadImages } from "../tools/picture-compare.mjs";
import { GLRenderer } from "../public/src/render.mjs";
import { ROOT } from "./parity-lib.mjs";

const maps = loadMaps();
const images = await loadImages();

function rgbHash(fb) {
  const n = fb.length / 4;
  const rgb = Buffer.alloc(n * 3);
  for (let i = 0; i < n; i++) {
    rgb[3 * i] = fb[4 * i];
    rgb[3 * i + 1] = fb[4 * i + 1];
    rgb[3 * i + 2] = fb[4 * i + 2];
  }
  return createHash("sha256").update(rgb).digest("hex");
}

for (const name of ["objects", "progression", "levels", "edges"]) {
  test(`game script "${name}": every frame's state and every screenshot equal the original's`, () => {
    const dir = join(ROOT, "evidence/game-gl", name);
    const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
    const native = gunzipSync(readFileSync(join(dir, "trace.jsonl.gz"))).toString("utf8").split("\n").filter(Boolean);
    const expected = new Map(manifest.screenshots.map((s) => [s.file, s.rgbSha256]));
    const renderer = new GLRenderer(images);
    const shots = [];
    const { lines } = runScript(readFileSync(join(ROOT, "tools/oracle/game-scripts", `${name}.txt`), "utf8"), {
      ...maps,
      renderer,
      onFrame(frame, game, names) {
        for (const file of names) shots.push({ file, frame, hash: rgbHash(renderer.fb) });
      },
    });
    assert.equal(lines.length, native.length, "number of frames");
    for (let i = 0; i < lines.length; i++) assert.equal(lines[i], summaryOf(native[i]), `trace line of frame ${i}`);
    assert.deepEqual(shots.map((s) => s.file).sort(), [...expected.keys()].sort(), "screenshots");
    for (const s of shots) assert.equal(s.hash, expected.get(s.file), `pixels of ${s.file} (frame ${s.frame})`);
  });
}

test("the evidence comes from Mesa 22.3.6's llvmpipe (stderr of each run)", () => {
  for (const name of ["objects", "progression", "levels", "edges"]) {
    const err = readFileSync(join(ROOT, "evidence/game-gl", name, "stderr.txt"), "utf8");
    assert.match(err, /GL_RENDERER: llvmpipe \(LLVM 15\.0\.6/);
    assert.match(err, /Mesa 22\.3\.6/);
  }
});
