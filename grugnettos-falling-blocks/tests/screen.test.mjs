// SPDX-License-Identifier: GPL-3.0-or-later

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fakeClock, replay } from "./replay.mjs";
import { NetrisLoop, originalKey } from "../public/src/loop.js";
import { formatTime, goalMessage, MessageLog } from "../public/src/screen.js";

// Screens printed by the original itself: see oracle/compare.mjs.
const fixtures = JSON.parse(readFileSync(new URL("./fixtures/screens.json", import.meta.url), "utf8"));

test("screens and event times match the original's", () => {
  assert.ok(fixtures.length >= 6);
  for (const { seed, inputs, screens } of fixtures) {
    const ours = replay(seed, inputs);
    for (const { index, lines } of screens) {
      assert.deepEqual(ours[index], lines, `seed ${seed}, screen ${index}`);
    }
  }
});

test("the clock is written like strftime %I:%M %p", () => {
  assert.equal(formatTime(new Date(2026, 0, 1, 0, 5)), "12:05 AM");
  assert.equal(formatTime(new Date(2026, 0, 1, 9, 30)), "09:30 AM");
  assert.equal(formatTime(new Date(2026, 0, 1, 12, 0)), "12:00 PM");
  assert.equal(formatTime(new Date(2026, 0, 1, 23, 59)), "11:59 PM");
});

test("the robot's message is written like sr.c PrintGoal", () => {
  const piece = [[1, 1, 0, 0], [0, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  assert.equal(goalMessage(3, piece), "Goal 3 :**  : ** :    :    :");
});

test("messages use ten lines in turn and blank the one after the newest", () => {
  const log = new MessageLog();
  for (let i = 0; i < 10; ++i) log.add(`m${i}`);
  assert.equal(log.lines[0], "");
  assert.equal(log.lines[9], "m9");
  log.add("m10");
  assert.equal(log.lines[0], "m10");
  assert.equal(log.lines[1], "");
});

function start() {
  const clock = fakeClock();
  const loop = new NetrisLoop({ seed: 5, scheduler: clock });
  return { clock, loop, game: loop.game };
}

test("the keys are the original's, with the arrows added", () => {
  assert.deepEqual(["j", "K", "l", " ", "m", "p", "f"].map(originalKey), ["j", "k", "l", " ", "m", "p", "f"]);
  assert.deepEqual(["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"].map(originalKey), ["j", "k", "l", "m"]);
  // ToggleSpy: it does something only in a game for two (match.test.mjs).
  assert.equal(originalKey("s"), "s");
  assert.equal(originalKey("x"), null);
});

test("hard drop pressed again and again does not keep the piece from locking", () => {
  const { clock, loop, game } = start();
  for (let i = 0; i < 20; ++i) {
    loop.key(" ");
    clock.advance(100000);
  }
  assert.ok(game.pieceSerial > 3, `only ${game.pieceSerial} pieces in two seconds`);
});

test("pause and faster keep the time the fall had left", () => {
  const { clock, loop, game } = start();
  const row = game.curY;
  clock.advance(200000);
  loop.key("p");
  clock.advance(5000000);
  assert.equal(game.curY, row);
  loop.key("p");
  loop.key("f");
  clock.advance(99999);
  assert.equal(game.curY, row);
  clock.advance(1);
  assert.equal(game.curY, row - 1);
  assert.equal(game.speed, 240000);
});
