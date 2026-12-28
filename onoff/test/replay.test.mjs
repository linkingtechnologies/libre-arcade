// SPDX-License-Identifier: GPL-3.0-or-later
// Dev tooling only. Long replays: a whole game from the title screen through
// all 25 levels, on the unmodified original and on the restored page at
// several display rates; the death and level-change pauses, to the step; and
// random key presses on every level. The restored page must equal the
// original frame by frame, sounds included (test/support/browser.mjs).

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { playedLevels } from "../tools/m2/draws.mjs";
import { simulate, fromKeys } from "../tools/m2/model.mjs";
import { serve, launch, compareWithOracle, runOracle, byStep, randomInputs, STEP } from "./support/browser.mjs";

const PUBLIC = fileURLToPath(new URL("../public/", import.meta.url));
const PORT = 9100 + Math.floor(Math.random() * 100);
const BASE = `http://127.0.0.1:${PORT}/`;
const fixtures = JSON.parse(await readFile(new URL("./fixtures/solutions.json", import.meta.url), "utf8"));
const levels = playedLevels(fixtures.seed);
const game = fixtures.fullGame;
const END = game.lastStep + 70; // past the last level change, into the congratulations
const q = (level) => `?seed=${fixtures.seed}&level=${encodeURIComponent(JSON.stringify(level))}`;

// sleep(delay) started in step n ends in the first later step m whose
// clock, built by repeated addition of STEP, reaches clock(n) + delay.
const clock = [0];
const time = (n) => { while (clock.length <= n) clock.push(clock.at(-1) + STEP); return clock[n]; };
const sleepEnd = (n, delay) => { let m = n + 1; while (time(m) < time(n) + delay) m++; return m; };

let server, browser;
before(async () => {
  server = await serve(PUBLIC, PORT);
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

test("the original plays the whole game from the title without a death, with the pauses to the step", async () => {
  const oracle = await runOracle(browser.cdp, `${BASE}original/index.html?seed=${fixtures.seed}`,
    { steps: END, inputs: game.keys });
  const at = (step) => oracle[step - 1]; // state after game step `step`
  for (const { level, vy, firstStep, goalStep, changeStep, resumeStep } of game.levels) {
    // Each level plays exactly as the model says, from its first step.
    const steps = goalStep - firstStep + 1;
    const model = simulate(levels[level - 1], fromKeys(game.keys, steps, firstStep - 1), { vy });
    assert.equal(model.at(-1).won, true);
    model.forEach((m, i) => {
      const o = at(firstStep + i);
      assert.deepEqual([o.x, o.y, o.on], [m.x, m.y, m.on], `level ${level}, step ${firstStep + i}`);
    });
    // advance(): 'finish' from the goal step; the level changes when the
    // first 1000 ms sleep ends, play resumes when the second one does.
    assert.equal(changeStep, sleepEnd(goalStep, 1000));
    assert.equal(resumeStep, sleepEnd(changeStep, 1000));
    assert.match(at(goalStep).body, /\bfinish\b/, `level ${level}: finish at the goal`);
    assert.match(at(changeStep - 1).body, /\bfinish\b/);
    assert.doesNotMatch(at(changeStep).body, /\bfinish\b/);
    assert.equal(at(changeStep - 1).level, String(level - 1));
    assert.equal(at(changeStep).level, String(level));
  }
  const end = oracle.at(-1);
  assert.equal(end.deaths, "0");
  assert.equal(end.level, "25");
  assert.equal(end.congrats, true);
  // The two pauses are 60 or 61 steps, as the float clock falls.
  const pauses = new Set(game.levels.flatMap((l) => [l.changeStep - l.goalStep, l.resumeStep - l.changeStep]));
  assert.deepEqual([...pauses].sort(), [60, 61]);
});

for (const rate of [60, 144, 240]) {
  test(`the whole game on the restored page at ${rate} Hz equals the original`, async () => {
    const { oracle, sound } = await compareWithOracle(browser.cdp, BASE, `?seed=${fixtures.seed}`, {
      rate, frames: Math.ceil(END * rate / 60), stepActions: byStep(game.keys),
    });
    assert.equal(oracle.at(-1).congrats, true);
    assert.equal(oracle.at(-1).deaths, "0");
    // 6 music sequences at load, a goal sound per level, the 2 win sequences.
    assert.equal(sound.filter(([step]) => step === 0).length, 6);
    for (const { goalStep } of game.levels) assert.ok(sound.some(([step]) => step === goalStep), `goal sound at ${goalStep}`);
  });
}

test("a death hides the guy for the 700 ms pause, to the step, and respawns him at the start", async () => {
  // Level 1: walk right into the gap.
  const level = levels[0];
  const stepActions = new Map([[0, [["down", "d"]]]]);
  const { oracle } = await compareWithOracle(browser.cdp, BASE, q(level), { rate: 144, frames: Math.ceil(160 * 144 / 60), stepActions });
  const death = oracle.findIndex((s) => s.guyHidden) + 1; // the step that died
  assert.ok(death > 0);
  const back = sleepEnd(death, 700);
  assert.equal(oracle[back - 2].guyHidden, true, "hidden until the pause ends");
  assert.equal(oracle[back - 1].guyHidden, false, "back when it ends");
  assert.deepEqual([oracle[back - 1].x, oracle[back - 1].y], level[0], "at the level's start");
  assert.equal(oracle[back - 1].deaths, "1");
  assert.match(oracle[death - 1].body, /\bdying\b/);
});

test("the guy keeps his vertical speed through a death, as in the original", async () => {
  // Fall into level 1's gap: vy is 10 at death and the respawned guy starts
  // falling at 10 px per step at once (reset() reloads x and y only).
  const { oracle } = await compareWithOracle(browser.cdp, BASE, q(levels[0]), {
    rate: 75, frames: Math.ceil(200 * 75 / 60), stepActions: new Map([[0, [["down", "d"]]], [60, [["up", "d"]]]]),
  });
  const back = oracle.findIndex((s, i) => i > 0 && oracle[i - 1].guyHidden && !s.guyHidden);
  assert.ok(back > 0);
  const [x0, y0] = levels[0][0];
  assert.deepEqual([oracle[back].x, oracle[back].y], [x0, y0]);
  assert.equal(oracle[back + 1].y, y0 + 1, "the floor is 1 px below the start: one step of the carried speed lands him");
});

// Collision and layers on every level: three seeds of random keys, 900
// game steps (15 s) each, on displays at 60, 75 and 144 Hz.
const RANDOM_RATES = [60, 75, 144];
for (const [i, level] of levels.entries()) {
  for (const k of [0, 1, 2]) {
    const rate = RANDOM_RATES[(i + k) % 3];
    test(`level ${i + 1}, random keys ${k + 1} of 3, at ${rate} Hz, equals the original`, async () => {
      const frames = Math.round(15 * rate);
      await compareWithOracle(browser.cdp, BASE, q(level), {
        rate, frames, actions: randomInputs(1000 + 3 * i + k, frames, rate),
      });
    });
  }
}

test("toggling inside a bar and onto spikes kills, a mid-air toggle does not, the layer survives a death, each event has its sound", async () => {
  // Floor in both layers, a dark-only pillar, light spikes beyond it.
  const course = [[40, 300], [700, 60], [[0, 348, 768, 132, 1], [0, 348, 768, 132, 0], [200, 250, 40, 98, 0]],
    [[400, 340, 48, 8, 1, "up"]]];
  const stepActions = new Map([
    [0, [["down", "d"]]],
    [27, [["down", " "], ["up", " "]]], // inside the pillar, switch to dark: dead
    [90, [["down", "w"]]], [91, [["up", "w"]]], // respawned in the dark, blocked by the pillar: jump
    [96, [["down", " "], ["up", " "]]], // mid-air, back to light; walk on into the spikes
  ]);
  const { oracle, sound } = await compareWithOracle(browser.cdp, BASE, q(course), { rate: 144, frames: Math.ceil(220 * 144 / 60), stepActions });
  const deathSteps = oracle.flatMap((s, i) => (s.guyHidden && !(oracle[i - 1] || {}).guyHidden ? [i + 1] : []));
  assert.equal(deathSteps.length, 2, "two deaths");
  const [inPillar, onSpikes] = deathSteps;
  assert.equal(inPillar, 28, "the toggle inside the pillar kills on the next step");
  assert.equal(oracle[inPillar - 1].on, false);
  const back = sleepEnd(inPillar, 700);
  assert.equal(oracle[back - 1].on, false, "respawned still in the dark layer");
  assert.ok(oracle[95].y < 300, "in the air when the toggle comes (before step 97)");
  assert.ok(onSpikes > 97 && oracle.slice(96, onSpikes - 1).every((st) => !st.guyHidden), "the mid-air toggle did not kill");
  assert.ok(oracle[onSpikes - 1].x + 26 > 400 && oracle[onSpikes - 1].x < 448, "the second death is on the spikes");
  assert.equal(oracle.at(-1).deaths, "2");
  // Sounds: one per toggle (two different ones), per jump, per death.
  const notesAt = (step) => sound.filter(([s]) => s === step).map(([, n]) => n.join(" "));
  const [toDark] = notesAt(27);
  const [toLight] = notesAt(96);
  assert.ok(toDark && toLight && toDark !== toLight, "switching to dark and to light sound different");
  assert.equal(notesAt(inPillar).length, 1, "a death sound");
  assert.deepEqual(notesAt(onSpikes), notesAt(inPillar), "the same death sound");
  assert.equal(notesAt(91).length, 1, "a jump sound on the step that jumps");
});
