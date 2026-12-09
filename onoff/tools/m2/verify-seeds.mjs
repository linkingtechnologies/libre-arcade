// SPDX-License-Identifier: GPL-3.0-or-later
// Libre Arcade tooling for ONOFF, not part of the game. Decision D13: the
// restored page draws its three random levels (12, 14 and 17) only from
// seeds checked here. A seed passes when, with mulberry32(seed) as
// Math.random, the original src/levels.js draws levels 12, 14 and 17 that
// can each be won from every vertical speed the guy can carry into a level
// (-20 to 10 px per step; the game only produces even values).
//   node tools/m2/verify-seeds.mjs <first seed> <last seed> > part.json
// tools/m2/make-draw-seeds.mjs merges the parts and writes the list into
// public/src/draws.js.

import { winnable } from "./model.mjs";
import { loadLevels, RANDOM_LEVELS } from "../m0/levels.mjs";
import { mulberry32 } from "./mulberry32.mjs";

export const SPEEDS = [];
for (let vy = -20; vy <= 10; vy += 2) SPEEDS.push(vy);

// The first starting speed from which the level cannot be won, or null.
export function failingSpeed(level) {
  for (const vy of SPEEDS) if (!winnable(level, { vy })) return vy;
  return null;
}

export function checkSeed(seed) {
  const levels = loadLevels(seed, mulberry32(seed));
  const failures = {};
  for (const n of RANDOM_LEVELS) {
    const vy = failingSpeed(levels[n - 1]);
    if (vy !== null) failures[n] = vy;
  }
  return { seed, ok: Object.keys(failures).length === 0, failures };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, "/").replace(/^\//, "")}`) {
  const [first, last] = process.argv.slice(2).map(Number);
  const results = [];
  for (let seed = first; seed <= last; seed++) {
    results.push(checkSeed(seed));
    process.stderr.write(`seed ${seed}\r`);
  }
  process.stdout.write(JSON.stringify(results) + "\n");
}
