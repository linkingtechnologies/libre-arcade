// SPDX-License-Identifier: GPL-3.0-or-later
// M2 evaluation tooling for ONOFF, not part of the game. Levels 12, 14 and
// 17 are drawn with Math.random when the game loads. This draws them for
// many seeds with the original src/levels.js and tells, for each draw,
// whether it can be won (tools/m2/model.mjs searches every input
// exhaustively, from the level's start with vy 0).
//   node tools/m2/random-levels.mjs [first seed] [last seed] > evidence/m2/random-levels.json
//
// Seeds feed mulberry32, not the tests' LCG: consecutive LCG seeds give
// almost the same first numbers, so they would sample the levels badly.

import { solve } from "./model.mjs";
import { loadLevels, RANDOM_LEVELS } from "../m0/levels.mjs";
import { mulberry32 } from "./mulberry32.mjs";

const [first = 1, last = 300] = process.argv.slice(2).map(Number);
const results = [];
for (let seed = first; seed <= last; seed++) {
  const levels = loadLevels(seed, mulberry32(seed));
  for (const n of RANDOM_LEVELS) {
    const { path, gaveUp, states } = solve(levels[n - 1]);
    results.push({ seed, level: n, winnable: path ? true : gaveUp ? null : false, steps: path ? path.length : null, states, data: path ? undefined : levels[n - 1] });
  }
  process.stderr.write(`seed ${seed}\r`);
}
const summary = Object.fromEntries(RANDOM_LEVELS.map((n) => {
  const r = results.filter((x) => x.level === n);
  return [n, { draws: r.length, winnable: r.filter((x) => x.winnable === true).length, unwinnable: r.filter((x) => x.winnable === false).length, undecided: r.filter((x) => x.winnable === null).length }];
}));
process.stdout.write(JSON.stringify({ generator: "mulberry32", seeds: [first, last], summary, results }, null, 1) + "\n");
process.stderr.write(`\n${JSON.stringify(summary)}\n`);
