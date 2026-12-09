// SPDX-License-Identifier: GPL-3.0-or-later
// M3 evaluation tooling for ONOFF, not part of the game. Writes
// test/fixtures/input-replay.json: a whole game from the title screen
// through all 25 levels without a death, as test/fixtures/solutions.json's
// fullGame, but playable on every input the restoration offers: keyboard,
// touch buttons and gamepad.
//   node tools/m3/make-input-replay.mjs
//
// The difference is the toggle. A key press is an event, so Space can
// switch the layer before two steps in a row; a gamepad is read once per
// step, so pressing B twice needs one step with B released in between.
// Three of the fewest-step solutions (levels 10, 15 and 22) toggle on two
// steps in a row, so this replay is searched with solve()'s toggleGap
// option. The whole-game construction is the same as in
// tools/m2/make-fixtures.mjs; test/input.test.mjs proves the result on the
// unmodified original.

import { writeFile } from "node:fs/promises";
import { solve, simulate, toKeys } from "../m2/model.mjs";
import { playedLevels } from "../m2/draws.mjs";

const SEED = 1;
const STEP = 1000 / 60;
const levels = playedLevels(SEED);

const clock = [0];
const time = (n) => {
  while (clock.length <= n) clock.push(clock.at(-1) + STEP);
  return clock[n];
};
const sleepEnd = (n, delay) => {
  let m = n + 1;
  while (time(m) < time(n) + delay) m++;
  return m;
};

const full = { keys: [[0, "down", "Enter"], [0, "up", "Enter"]], levels: [] };
let first = 0;
let vy = 0;
for (const [i, level] of levels.entries()) {
  const { path } = solve(level, { vy, toggleGap: true });
  if (!path) throw new Error(`level ${i + 1} from vy ${vy}: no solution`);
  path.forEach((input, k) => {
    if (input.toggle && k > 0 && path[k - 1].toggle) throw new Error(`level ${i + 1}: toggles on two steps in a row`);
  });
  const trace = simulate(level, path, { vy });
  if (!trace.at(-1).won) throw new Error(`level ${i + 1}: model replay does not win`);
  full.keys.push(...toKeys(path, first));
  const goalStep = first + path.length;
  const changeStep = sleepEnd(goalStep, 1000);
  const resumeStep = sleepEnd(changeStep, 1000);
  full.levels.push({ level: i + 1, vy, steps: path.length, firstStep: first + 1, goalStep, changeStep, resumeStep });
  vy = trace.at(-1).vy;
  first = resumeStep;
  console.log(`level ${i + 1}: ${path.length} steps`);
}
full.lastStep = full.levels.at(-1).changeStep;

const out = {
  about: "A whole ONOFF game at 60 game steps per second with no layer toggle on two steps in a row, so that keyboard, touch buttons and a gamepad (read once per step) can all play it. Found by tools/m3/make-input-replay.mjs (tools/m2/model.mjs, toggleGap) and checked on the unmodified original by test/input.test.mjs. Keys: [step, down|up, key], step k = before game step k+1.",
  seed: SEED,
  ...full,
};
await writeFile(new URL("../../test/fixtures/input-replay.json", import.meta.url), JSON.stringify(out) + "\n");
console.log("whole game:", full.lastStep, "steps");
