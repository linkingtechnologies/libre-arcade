// SPDX-License-Identifier: GPL-3.0-or-later
// M2 evaluation tooling for ONOFF, not part of the game. Writes
// test/fixtures/solutions.json: a winning input replay for each of the 25
// levels (seed 1, as the tests load them), and one for a whole game from the
// title screen through all 25 levels without a death.
//   node tools/m2/make-fixtures.mjs
//
// The replays are found by tools/m2/model.mjs and proved by the tests on the
// unmodified original, not here.

import { writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { solve, simulate, toKeys } from "./model.mjs";
import { loadLevels, RANDOM_LEVELS } from "../m0/levels.mjs";
import { mulberry32 } from "./mulberry32.mjs";
import { playedLevels, pickedSeed } from "./draws.mjs";

const SEED = 1;
const STEP = 1000 / 60;
// The levels as the restored page plays them under ?seed=1: the 22 fixed
// ones, and the random ones drawn from the seed public/src/draws.js picks.
const levels = playedLevels(SEED);
const hash = (level) => createHash("sha256").update(JSON.stringify(level)).digest("hex").slice(0, 16);

// Game clock at the end of step n, built by repeated addition exactly as
// the harness (vt += dt) and src/fixed-step.js (gameTime += STEP) build it.
const clock = [0];
const time = (n) => {
  while (clock.length <= n) clock.push(clock.at(-1) + STEP);
  return clock[n];
};
// sleep(delay) started during step n resolves in the first later step m
// with time(m) >= time(n) + delay (src/sleep.js).
const sleepEnd = (n, delay) => {
  let m = n + 1;
  while (time(m) < time(n) + delay) m++;
  return m;
};

const perLevel = levels.map((level, i) => {
  const { path } = solve(level);
  if (!path) throw new Error(`level ${i + 1}: no solution`);
  return { level: i + 1, hash: hash(level), steps: path.length, keys: toKeys(path) };
});

// The whole game. Event step k means "before game step k+1". Enter at 0
// starts level 1, whose first step is step 1. After the goal is touched in
// step g, advance() sleeps 1000 ms (the level changes when that ends, in
// step m) and 1000 ms more (ends in step n); the next level's first step is
// n + 1. The guy keeps his vertical speed across the change.
const full = { keys: [[0, "down", "Enter"], [0, "up", "Enter"]], levels: [] };
let first = 0; // event step of the level's first input
let vy = 0;
for (const [i, level] of levels.entries()) {
  const { path } = solve(level, { vy });
  if (!path) throw new Error(`level ${i + 1} from vy ${vy}: no solution`);
  const trace = simulate(level, path, { vy });
  if (!trace.at(-1).won) throw new Error(`level ${i + 1}: model replay does not win`);
  full.keys.push(...toKeys(path, first));
  const goalStep = first + path.length; // the step (1-based) that touched the goal
  const changeStep = sleepEnd(goalStep, 1000);
  const resumeStep = sleepEnd(changeStep, 1000);
  full.levels.push({ level: i + 1, vy, firstStep: first + 1, goalStep, changeStep, resumeStep });
  vy = trace.at(-1).vy;
  first = resumeStep;
}
full.lastStep = full.levels.at(-1).changeStep;

// Other draws of the three random levels (mulberry32 seeds, as
// tools/m2/random-levels.mjs), each with its data and a winning replay.
const randomDraws = [];
for (const seed of [1, 2, 3, 4, 5]) {
  const drawn = loadLevels(seed, mulberry32(seed));
  for (const n of RANDOM_LEVELS) {
    const { path } = solve(drawn[n - 1]);
    if (path) randomDraws.push({ seed, level: n, data: drawn[n - 1], steps: path.length, keys: toKeys(path) });
  }
}

await mkdir(new URL("../../test/fixtures/", import.meta.url), { recursive: true });
const out = {
  about: "Winning ONOFF inputs at 60 game steps per second, found by tools/m2/model.mjs (breadth-first, fewest steps) and checked on the unmodified original by test/levels.test.mjs and test/replay.test.mjs. Keys: [step, down|up, key], step k = before game step k+1.",
  seed: SEED,
  drawSeed: pickedSeed(SEED),
  levels: perLevel,
  fullGame: full,
  randomDraws,
};
await writeFile(new URL("../../test/fixtures/solutions.json", import.meta.url), JSON.stringify(out) + "\n");
console.log(perLevel.map((l) => `${l.level}:${l.steps}`).join(" "));
console.log("full game:", full.lastStep, "steps,", full.levels.filter((l) => l.vy !== 0).map((l) => `level ${l.level} starts with vy ${l.vy}`).join(", ") || "every level starts with vy 0");
