// SPDX-License-Identifier: GPL-3.0-or-later
// M0 evaluation tooling for ONOFF. Replays the same deterministic input
// script on every original level in several builds and reports whether the
// per-frame states agree. Each level is loaded through the game's own
// ?level= URL feature, so all builds run the very same level data.
//
// Usage: node tools/m0/replay-levels.mjs <fps> <seed> <name=dir[:file]> ...

import { serve, launch, open, run } from "./harness.mjs";
import { loadLevels, lcg } from "./levels.mjs";

const [fpsArg, seedArg, ...specs] = process.argv.slice(2);
const fps = Number(fpsArg), seed = Number(seedArg);
const FRAMES = 15 * fps; // fifteen seconds of play per level
const levels = loadLevels(seed);

// Inputs: every so often press or release one of the game's keys at random.
function script(levelIndex) {
  const rnd = lcg(1000 + levelIndex);
  const keys = ["a", "d", "w", " ", "ArrowLeft", "ArrowRight", "ArrowUp"];
  const down = new Set();
  const actions = new Map();
  for (let f = 1; f < FRAMES; f++) {
    if (rnd() < 6 / fps) {
      const key = keys[Math.floor(rnd() * keys.length)];
      const list = [];
      if (key === " ") list.push(["down", " "], ["up", " "]);
      else if (down.has(key)) { down.delete(key); list.push(["up", key]); }
      else { down.add(key); list.push(["down", key]); }
      actions.set(f, list);
    }
  }
  return actions;
}

const builds = specs.map((s, i) => {
  const [name, rest] = s.split("=");
  const [dir, file = "index.html"] = rest.split("::");
  return { name, dir, file, port: 8740 + i };
});

const servers = await Promise.all(builds.map((b) => serve(b.dir, b.port)));
const browser = await launch();
const report = { fps, seed, frames: FRAMES, levels: [] };

for (let i = 0; i < levels.length; i++) {
  const traces = [];
  for (const b of builds) {
    await open(browser.cdp, `http://127.0.0.1:${b.port}/${b.file}?seed=${seed}&level=${encodeURIComponent(JSON.stringify(levels[i]))}`);
    traces.push(await run(browser.cdp, { frames: FRAMES, dt: 1000 / fps, actions: script(i) }));
  }
  const ref = JSON.stringify(traces[0]);
  const same = traces.map((t) => JSON.stringify(t) === ref);
  const firstDiff = traces.slice(1).map((t) => t.findIndex((s, f) => JSON.stringify(s) !== JSON.stringify(traces[0][f])));
  const t0 = traces[0];
  report.levels.push({
    level: i + 1,
    agree: same.every(Boolean),
    firstDiff,
    deaths: t0.at(-1).deaths,
    reachedGoal: t0.some((s) => s.body.includes("finish")),
    distinctPositions: new Set(t0.map((s) => s.x + "," + s.y)).size,
  });
  process.stderr.write(`level ${i + 1}: ${same.every(Boolean) ? "agree" : "DIFFER " + firstDiff}\n`);
}

console.log(JSON.stringify({ builds: builds.map((b) => b.name), ...report }, null, 1));
await browser.close();
for (const s of servers) s.close();
