// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { chooseShape, shapeCells } from "../public/src/engine.js";
import { LEVELS, NetrisMatch, SPEEDS } from "../public/src/match.js";
import { PAUSE, schedule } from "../public/src/pace.js";
import { PLAYERS } from "../public/src/players.js";
import { paceCases, paceDifferences } from "./pace_cases.mjs";
import { fakeClock, replayTwo } from "./replay.mjs";

function draws(seed = 1) {
  let state = seed;
  return () => (state = (state * 48271) % 2147483647);
}

function start({ player = "bcts", step = 120000, seed = 5 } = {}) {
  const clock = fakeClock();
  const match = new NetrisMatch({ seed, scheduler: clock, player, step, random: draws() });
  return { clock, match, you: match.you.game, them: match.them.game };
}

// Rows on the floor full but for the columns given.
function fill(game, rows, gaps) {
  for (let y = 0; y < rows; ++y) {
    for (let x = 0; x < game.board.width; ++x) if (!gaps.includes(x)) game.board.setBlock(y, x, 1);
  }
}

const junkRows = (game) => {
  let rows = 0;
  while ([...Array(10).keys()].filter((x) => game.board.getRaw(rows, x) === 1).length === 9) ++rows;
  return rows;
};

test("the waits between the keys are the ones xtbot's make_simkeys puts", () => {
  const expected = JSON.parse(readFileSync(new URL("./fixtures/pace.json", import.meta.url)));
  assert.deepEqual(paceDifferences(paceCases(300, 1996), expected), []);
});

test("no wait among the keys when the pile is near the top, two before the drop", () => {
  assert.deepEqual(schedule(["Rotate", "Left", "Left"], 4, draws()), ["Rotate", "Left", "Left", PAUSE, PAUSE, "Drop"]);
  assert.deepEqual(schedule([], 19, draws()), [PAUSE, PAUSE, "Drop"]);
  assert.equal(schedule(["Left", "Left", "Left"], 19, draws()).filter((k) => k === PAUSE).length, 4);
});

test("the waits among the keys cost at most the empty rows less four", () => {
  const keys = Array(5).fill("Left");
  const among = (empty, wait) => schedule(keys, empty, draws(), wait, 300000).filter((k) => k === PAUSE).length - 2;
  assert.equal(among(11, 300000), 4); // a wait is a row, as in xtbot: 7 rows, 4 gaps
  assert.equal(among(11, 700000), 3); // 3 waits cost 7 rows
  assert.equal(among(6, 700000), 0); // 2 rows do not pay for one
  assert.equal(among(6, 120000), 4); // 2 rows pay for 5
});

test("both players get the same pieces", () => {
  const { clock, you, them } = start({ player: "xlock" });
  assert.equal(you.curShape, them.curShape);
  clock.advance(3e6);
  assert.equal(you.pieceSerial, them.pieceSerial);
});

test("two, three and four rows send one, two and four rows of junk", () => {
  for (const [lines, junk] of [[1, 0], [2, 1], [3, 2], [4, 4]]) {
    const { match, them } = start();
    match.sendJunk(match.them, lines);
    assert.equal(junkRows(them), junk, `${lines} rows`);
  }
});

test("a piece that clears two rows raises the other board by one", () => {
  const { clock, match, you, them } = start({ player: "xlock" });
  fill(you, 2, [4, 5]);
  you.board.eraseShape(you.curShape, you.curY, you.curX);
  // A square over the two gaps.
  you.curShape = [...Array(7).keys()].map((i) => ({ next: () => Math.ceil((i * 32768) / 7) }))
    .map((rng) => chooseShape(rng)).find((s) => shapeCells(s, 0, 0).length === 4
      && new Set(shapeCells(s, 0, 0).map(([r]) => r)).size === 2
      && new Set(shapeCells(s, 0, 0).map(([, c]) => c)).size === 2);
  const columns = shapeCells(you.curShape, 0, 0).map(([, c]) => c);
  you.curX = 4 - Math.min(...columns);
  you.board.plotShape(you.curShape, you.curY, you.curX, true);
  match.key(" ");
  clock.advance(300000);
  assert.equal(you.linesCleared, 2);
  assert.equal(junkRows(them), 1);
});

test("no piece lands with keys still to be typed, at any speed", () => {
  for (const { step, name } of SPEEDS) {
    for (const player of ["custom", "bcts"]) {
      const { clock, match, you, them } = start({ player, step });
      let cut = 0, pieces = 0;
      const next = them.startNewPiece.bind(them);
      them.startNewPiece = (shape) => {
        ++pieces;
        if (match.planned === them.pieceSerial) cut += match.queue.some((key) => key !== PAUSE && key !== "Drop");
        return next(shape);
      };
      for (let i = 0; i < 600 && !match.result; ++i) {
        clock.advance(1e6);
        you.board.cells.fill(0); // your side never fills up
        you.board.plotShape(you.curShape, you.curY, you.curX, true);
      }
      assert.ok(pieces > 100, `${player}, ${name}`);
      assert.equal(cut, 0, `${player}, ${name}`);
    }
  }
});

test("the computer player of every level places its pieces and clears rows, at every speed", () => {
  for (const { step, name } of SPEEDS) {
    for (const player of LEVELS.flatMap(({ players }) => players)) {
      const { clock, match, them } = start({ player, step });
      // Only the opponent is watched: your side is paused by never filling up.
      for (let i = 0; i < 60 && !match.result; ++i) {
        clock.advance(1e6);
        match.you.game.board.cells.fill(0);
        match.you.game.board.plotShape(match.you.game.curShape, match.you.game.curY, match.you.game.curX, true);
      }
      assert.ok(them.pieceSerial > 10, `${player}, ${name}: ${them.pieceSerial} pieces`);
      assert.ok(them.linesCleared > 0, `${player}, ${name}: no row cleared`);
    }
  }
});

test("a piece that rests before it is wholly in sight is still played, but not by sr", () => {
  for (const player of ["bcts", "sr"]) {
    const { match, them } = start({ player, seed: 1 });
    // A new piece over a pile that reaches just under it, open on the left.
    them.board.cells.fill(0);
    them.startNewPiece(them.curShape);
    const cells = shapeCells(them.curShape, them.curY, them.curX);
    assert.ok(cells.some(([row]) => row >= them.board.visible), "the piece shows only in part");
    const floor = Math.min(...cells.map(([row]) => row));
    for (let y = 0; y < floor; ++y) {
      for (let x = 2; x < them.board.width; ++x) them.board.setBlock(y, x, 1);
    }
    const before = them.curX;
    match.theirEvent();
    assert.equal(match.planned === them.pieceSerial, player !== "sr", player);
    assert.equal(them.curX !== before, player !== "sr", player);
  }
});

test("pause stops both boards and the opponent's keys", () => {
  const { clock, match, you, them } = start();
  clock.advance(450000);
  match.key("p");
  const before = [you.curY, them.curY, them.curX, match.queue.length];
  clock.advance(10e6);
  assert.deepEqual([you.curY, them.curY, them.curX, match.queue.length], before);
  match.key("p");
  clock.advance(3e6);
  assert.ok(them.pieceSerial > 1);
});

test("f does nothing and s stops watching the other board", () => {
  const { clock, match, you } = start();
  match.key("f");
  assert.equal(you.speed, 300000);
  match.key("s");
  const seen = JSON.stringify(match.screen("").chars);
  clock.advance(3e6);
  const row = (screen) => screen.chars.map((r) => r.slice(23, 45).join(""));
  assert.deepEqual(row(match.screen("")), row({ chars: JSON.parse(seen) }));
  match.key("s");
  assert.notDeepEqual(row(match.screen("")), row({ chars: JSON.parse(seen) }));
});

test("the one still standing wins, and then nothing moves", () => {
  const { clock, match, you, them } = start({ player: "xlock" });
  fill(you, 19, [0]);
  clock.advance(5e6);
  assert.equal(match.result, "lost");
  assert.ok(you.gameOver);
  const where = [them.curY, them.curX, them.pieceSerial];
  clock.advance(5e6);
  match.key("p");
  assert.deepEqual([them.curY, them.curX, them.pieceSerial], where);
});

test("every speed is faster than the one before it", () => {
  for (let i = 1; i < SPEEDS.length; ++i) assert.ok(SPEEDS[i].step < SPEEDS[i - 1].step, SPEEDS[i].name);
});

test("every level names players there are", () => {
  for (const { players } of LEVELS) for (const player of players) assert.ok(PLAYERS[player], player);
});

test("the screens of a game for two, and the junk sent, match the original's", () => {
  const games = JSON.parse(readFileSync(new URL("./fixtures/screens_two.json", import.meta.url)));
  for (const { seed, inputs, sent, screens } of games) {
    const ours = replayTwo(seed, inputs);
    assert.deepEqual(ours.sent, sent, `seed ${seed}`);
    for (const { index, lines } of screens) assert.deepEqual(ours.screens[index], lines, `seed ${seed}, screen ${index}`);
  }
});
