// SPDX-License-Identifier: GPL-3.0-or-later
// Dev tooling only. The restored page (game.html + src/fixed-step.js) must
// play exactly like the unmodified original at 60 Hz, whatever the display's
// refresh rate. See test/support/browser.mjs for the method and
// specs/design.md, "Fixed 60 Hz step".

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadLevels } from "../tools/m0/levels.mjs";
import {
  serve, launch, openDisplay, runDisplay, compareWithOracle, randomInputs, STEP, MAX_CATCH_UP,
} from "./support/browser.mjs";

const PUBLIC = fileURLToPath(new URL("../public/", import.meta.url));
const PORT = 8830 + Math.floor(Math.random() * 100);
const RATES = [30, 50, 60, 75, 90, 120, 144, 165, 240];
const levels = loadLevels(1);

let server, browser;
before(async () => {
  server = await serve(PUBLIC, PORT);
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

const q = (level) => `?seed=1&level=${encodeURIComponent(JSON.stringify(level))}`;

const compare = (level, rate, seconds, actions) =>
  compareWithOracle(browser.cdp, `http://127.0.0.1:${PORT}/`, q(level), { rate, frames: Math.round(seconds * rate), actions });

// A physics course: walk, held jump, tap jump, layer toggle through a
// dark-only wall, spikes, and the goal.
const COURSE = [[40, 300], [700, 320], [[0, 348, 768, 132, 1], [0, 348, 768, 132, 0], [300, 200, 16, 148, 0]],
  [[480, 340, 64, 8, 1, "up"]]];

for (const rate of RATES) {
  test(`physics course at a ${rate} Hz display matches the original at 60 Hz`, async () => {
    const s = (sec) => Math.round(sec * rate);
    const actions = new Map([
      [s(0.1), [["down", "d"]]],
      [s(0.3), [["down", "w"]]], [s(0.6), [["up", "w"]]],
      [s(0.8), [["down", " "], ["up", " "]]], // dark: the wall blocks
      [s(1.4), [["down", " "], ["up", " "]]], // light again: walk through, on to the spikes
      [s(3.0), [["down", "w"]]], [s(3.0) + 1, [["up", "w"]]],
    ]);
    const { out, total, oracle } = await compare(COURSE, rate, 5, actions);
    assert.ok(oracle.some((st) => st.guyHidden), "the course includes a death");
    assert.ok(Math.abs(total - 5 * 60) <= 1, `5 s of display gave ${total} game steps`);
    assert.ok(out.length > 0);
  });
}

for (const n of [1, 13, 15, 25]) {
  for (const rate of [30, 144]) {
    test(`level ${n} with random inputs at a ${rate} Hz display matches the original`, async () => {
      await compare(levels[n - 1], rate, 6, randomInputs(100 + n, Math.round(6 * rate), rate));
    });
  }
}

test("a long pause runs at most a few steps instead of fast-forwarding", async () => {
  // Guy in mid-air above a pit when the display stalls for 5 s.
  const pit = [[100, 0], [700, 20], [], []];
  await openDisplay(browser.cdp, `http://127.0.0.1:${PORT}/game.html${q(pit)}`);
  const { out } = await runDisplay(browser.cdp, { frames: 8, dt: STEP, gaps: new Map([[4, 5000]]) });
  assert.equal(out[4].steps - out[3].steps, MAX_CATCH_UP);
  assert.equal(out[4].state.guyHidden, false, "no death caused by the pause itself");
});
