// SPDX-License-Identifier: GPL-3.0-or-later
// Libre Arcade tooling for ONOFF, not part of the game. Merges the parts
// written by tools/m2/verify-seeds.mjs (evidence/m2/seeds/part-*.json) into
// evidence/m2/draw-seeds.json, and writes the first COUNT seeds that passed
// into public/src/draws.js, between its SEEDS markers.
//   node tools/m2/make-draw-seeds.mjs [count, default 256]

import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { DRAWS_JS, drawSeeds } from "./draws.mjs";

const COUNT = Number(process.argv[2] ?? 256);
const dir = new URL("../../evidence/m2/seeds/", import.meta.url);
const results = readdirSync(dir).filter((f) => /^part-\d+\.json$/.test(f))
  .flatMap((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")))
  .sort((x, y) => x.seed - y.seed);
for (let i = 1; i < results.length; i++) {
  if (results[i].seed !== results[i - 1].seed + 1) throw new Error(`seed ${results[i - 1].seed + 1} missing`);
}
const passed = results.filter((r) => r.ok).map((r) => r.seed);
if (passed.length < COUNT) throw new Error(`only ${passed.length} seeds passed, ${COUNT} wanted`);
const seeds = passed.slice(0, COUNT);

writeFileSync(new URL("../../evidence/m2/draw-seeds.json", import.meta.url), JSON.stringify({
  about: "Decision D13. mulberry32 seeds checked by tools/m2/verify-seeds.mjs: with each, the original src/levels.js draws levels 12, 14 and 17 that can each be won from every starting vertical speed (-20 to 10, even). failures: the levels that cannot, with the first speed found. seeds: the list written into public/src/draws.js (the first that passed, in order).",
  checked: [results[0].seed, results.at(-1).seed],
  passed: passed.length,
  failed: results.filter((r) => !r.ok),
  seeds,
}, null, 1) + "\n");

let src = readFileSync(DRAWS_JS, "utf8");
const lines = [];
for (let i = 0; i < seeds.length; i += 16) lines.push("    " + seeds.slice(i, i + 16).join(", "));
src = src.replace(/(\/\/ SEEDS-BEGIN\n\s*const SEEDS = )\[[\d,\s]*\](;\n\s*\/\/ SEEDS-END)/, `$1[\n${lines.join(",\n")},\n  ]$2`);
writeFileSync(DRAWS_JS, src);
if (JSON.stringify(drawSeeds(src)) !== JSON.stringify(seeds)) throw new Error("draws.js list not written as expected");
console.log(`${results.length} seeds checked, ${passed.length} passed; ${seeds.length} written (${seeds[0]}..${seeds.at(-1)})`);
