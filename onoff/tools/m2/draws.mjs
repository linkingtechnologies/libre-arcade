// SPDX-License-Identifier: GPL-3.0-or-later
// Libre Arcade tooling for ONOFF, not part of the game. The levels as the
// restored page draws them (decision D13, public/src/draws.js): draws.js
// picks a seed from its list with the page's Math.random (in the tests, the
// harness's LCG from ?seed=), then levels.js draws from mulberry32(seed).

import { readFileSync } from "node:fs";
import { loadLevels, lcg } from "../m0/levels.mjs";
import { mulberry32 } from "./mulberry32.mjs";

export const DRAWS_JS = new URL("../../public/src/draws.js", import.meta.url);

export function drawsSource() {
  return readFileSync(DRAWS_JS, "utf8");
}

// The list between the SEEDS-BEGIN and SEEDS-END markers.
export function drawSeeds(source = drawsSource()) {
  const m = source.match(/\/\/ SEEDS-BEGIN\n\s*const SEEDS = (\[[\d,\s]*\]);\n\s*\/\/ SEEDS-END/);
  if (!m) throw new Error("draws.js: no SEEDS list between the markers");
  return (m[1].match(/\d+/g) || []).map(Number);
}

// The seed draws.js picks when Math.random is the harness's LCG for ?seed=.
export function pickedSeed(testSeed, seeds = drawSeeds()) {
  return seeds[Math.floor(lcg(testSeed)() * seeds.length)];
}

// All 25 levels as the restored page (and the oracle with draws.js
// injected) has them under ?seed=testSeed.
export function playedLevels(testSeed) {
  return loadLevels(0, mulberry32(pickedSeed(testSeed)));
}
