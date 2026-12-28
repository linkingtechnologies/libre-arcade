// SPDX-License-Identifier: GPL-3.0-or-later
// Dev tooling only. Every level can be won: a winning input replay per level
// (test/fixtures/solutions.json, found by tools/m2/model.mjs) is played on
// the unmodified original, whose trace must equal the model's at every step
// and end with the level won, then on the restored page at 144 Hz, which must
// equal the original frame by frame, sounds included.

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { playedLevels, pickedSeed, drawSeeds, drawsSource } from "../tools/m2/draws.mjs";
import { mulberry32 } from "../tools/m2/mulberry32.mjs";
import { checkSeed } from "../tools/m2/verify-seeds.mjs";
import { simulate, fromKeys } from "../tools/m2/model.mjs";
import { serve, launch, compareWithOracle, byStep } from "./support/browser.mjs";

const PUBLIC = fileURLToPath(new URL("../public/", import.meta.url));
const PORT = 9000 + Math.floor(Math.random() * 100);
const BASE = `http://127.0.0.1:${PORT}/`;
const fixtures = JSON.parse(await readFile(new URL("./fixtures/solutions.json", import.meta.url), "utf8"));
const levels = playedLevels(fixtures.seed);
const q = (level) => `?seed=${fixtures.seed}&level=${encodeURIComponent(JSON.stringify(level))}`;
const AFTER_GOAL = 150; // steps: the two 1000 ms pauses of advance(), then the congratulations

let server, browser;
before(async () => {
  server = await serve(PUBLIC, PORT);
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

// Decision D13: public/src/draws.js draws the random levels from a list of
// seeds checked offline (tools/m2/verify-seeds.mjs).
const evidence = JSON.parse(await readFile(new URL("../evidence/m2/draw-seeds.json", import.meta.url), "utf8"));

test("draws.js lists exactly the seeds that passed the offline check", () => {
  const seeds = drawSeeds();
  assert.equal(seeds.length, 256);
  assert.deepEqual(seeds, evidence.seeds);
  const failed = new Set(evidence.failed.map((r) => r.seed));
  assert.ok(seeds.every((s) => !failed.has(s) && s >= evidence.checked[0] && s <= evidence.checked[1]));
});

test("draws.js picks a listed seed with the page's Math.random and replaces it with mulberry32", () => {
  const seeds = drawSeeds();
  for (const [r, index] of [[0, 0], [0.5, seeds.length / 2], [0.9999999, seeds.length - 1]]) {
    const math = Object.create(Math);
    math.random = () => r;
    vm.runInNewContext(drawsSource(), { Math: math });
    const reference = mulberry32(seeds[index]);
    for (let i = 0; i < 50; i++) assert.equal(math.random(), reference(), `seed ${seeds[index]}, number ${i}`);
  }
});

test("the seed the tests play is checked again here", () => {
  assert.equal(fixtures.drawSeed, pickedSeed(fixtures.seed));
  assert.deepEqual(checkSeed(fixtures.drawSeed), { seed: fixtures.drawSeed, ok: true, failures: {} });
});

test("the fixtures are for these levels", () => {
  assert.equal(fixtures.levels.length, 25);
  for (const { level, hash } of fixtures.levels) {
    assert.equal(createHash("sha256").update(JSON.stringify(levels[level - 1])).digest("hex").slice(0, 16), hash, `level ${level}`);
  }
});

for (const { level, steps, keys } of fixtures.levels) {
  test(`level ${level} is won in ${steps} steps, on the original and on the restored page`, async () => {
    const model = simulate(levels[level - 1], fromKeys(keys, steps));
    assert.equal(model.length, steps);
    assert.equal(model.at(-1).won, true, "the model wins");
    const rate = 144;
    const { oracle, sound } = await compareWithOracle(browser.cdp, BASE, q(levels[level - 1]), {
      rate, frames: Math.ceil((steps + AFTER_GOAL) * rate / 60), stepActions: byStep(keys),
    });
    model.forEach((m, i) => {
      const o = oracle[i];
      assert.deepEqual([o.x, o.y, o.on, o.guyHidden], [m.x, m.y, m.on, false], `step ${i + 1}: original vs model`);
    });
    const end = oracle.at(-1);
    assert.equal(end.congrats, true, "the original shows the congratulations");
    assert.equal(end.deaths, "0");
    assert.equal(end.level, "1");
    assert.ok(sound.some(([step]) => step === steps), "the goal sound plays on the winning step");
  });
}

// Other draws of the random levels 12, 14 and 17 (fixtures.randomDraws,
// tools/m2/make-fixtures.mjs): passed as ?level= data, each must be won on
// the original exactly as the model plays it, and on the restored page.
for (const { seed, level, data, steps, keys } of fixtures.randomDraws) {
  test(`random level ${level}, draw ${seed}, is won in ${steps} steps on both pages`, async () => {
    const model = simulate(data, fromKeys(keys, steps));
    assert.equal(model.at(-1).won, true, "the model wins");
    const rate = 90;
    const { oracle } = await compareWithOracle(browser.cdp, BASE, q(data), {
      rate, frames: Math.ceil((steps + AFTER_GOAL) * rate / 60), stepActions: byStep(keys),
    });
    model.forEach((m, i) => assert.deepEqual([oracle[i].x, oracle[i].y, oracle[i].on], [m.x, m.y, m.on], `step ${i + 1}`));
    assert.equal(oracle.at(-1).congrats, true);
    assert.equal(oracle.at(-1).deaths, "0");
  });
}
