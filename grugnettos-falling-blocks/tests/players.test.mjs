// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { NetrisBoard, chooseShape, shapeCells } from "../public/src/engine.js";
import { NetrisLoop } from "../public/src/loop.js";
import { legalMoves } from "../public/src/moves.js";
import { PLAYERS, WEIGHTS, chooseMove, shortName, year } from "../public/src/players.js";
import { fakeClock } from "./replay.mjs";

// The seven shapes of the game, one for each weight step of the chooser.
const SHAPES = Array.from({ length: 7 }, (_, i) => chooseShape({ next: () => Math.ceil((i * 32768) / 7) }));

const key = (cells) => cells.map(([row, x]) => `${row},${x}`).sort().join(" ");

// The same cells moved to the bottom left corner.
function outline(cells) {
  const low = Math.min(...cells.map(([row]) => row));
  const left = Math.min(...cells.map(([, x]) => x));
  return key(cells.map(([row, x]) => [row - low, x - left]));
}

function outlines(shape) {
  const seen = new Set();
  for (let s = shape; !seen.has(outline(shapeCells(s, 0, 0))); s = s.rotateTo) seen.add(outline(shapeCells(s, 0, 0)));
  return seen;
}

test("the weights are the published ones", () => {
  const order = ["landingHeight", "erodedCells", "rowTransitions", "columnTransitions",
    "cumulativeWells", "holes", "holeDepth", "rowsWithHoles"];
  assert.deepEqual(order.map((n) => WEIGHTS.dellacherie[n]), [-1, 1, -1, -1, -1, -4, 0, 0]);
  assert.deepEqual(order.map((n) => WEIGHTS.bcts[n]), [-12.63, 6.6, -9.22, -19.77, -10.49, -13.08, -1.61, -24.04]);
});

test("on a low board the legal moves are exactly PyTetris's placements", () => {
  const reference = JSON.parse(readFileSync(new URL("./fixtures/features.json", import.meta.url)));
  let compared = 0;
  for (const state of reference.cases) {
    // Higher piles can block a rotation or a shift that PyTetris does not check.
    if (state.rows.length > 12) continue;
    const wanted = new Set(state.placements.map((p) => outline(p.cells)));
    const shape = SHAPES.find((s) => [...wanted].every((o) => outlines(s).has(o)) && outlines(s).size === wanted.size);
    assert.ok(shape, `no shape for piece ${state.piece}`);
    const board = new NetrisBoard();
    state.rows.forEach((row, y) => [...row].forEach((c, x) => c === "#" && board.setBlock(y, x, 1)));
    const mine = legalMoves(board, shape, 17, 5).map((move) => key(move.cells));
    assert.deepEqual(mine.sort(), state.placements.map((p) => key(p.cells)).sort());
    compared++;
  }
  assert.ok(compared > 50, `${compared} boards`);
});

test("a wall of blocks stops the moves behind it", () => {
  const board = new NetrisBoard();
  // A column beside the falling piece: it cannot cross to the left of it.
  for (let row = 0; row < 20; ++row) board.setBlock(row, 2, 1);
  for (const move of legalMoves(board, SHAPES[1], 17, 6)) {
    assert.ok(move.cells.every(([, x]) => x > 2), key(move.cells));
  }
});

// Plays with a robot and checks every command and every landing.
function play(player, seed, pieces) {
  const clock = fakeClock();
  const loop = new NetrisLoop({ seed, scheduler: clock, player });
  const command = loop.command.bind(loop);
  let refused = 0;
  loop.command = (name) => {
    const y = loop.game.curY;
    const done = command(name);
    // Drop answers false when the piece is already at the bottom: no move lost.
    if (!done && !(name === "Drop" && y === loop.game.curY)) refused++;
    return done;
  };
  loop.toggleRobot();
  while (!loop.game.gameOver && loop.game.pieceSerial <= pieces) clock.advance(loop.game.speed);
  return { refused, lines: loop.game.linesCleared, pieces: loop.game.pieceSerial, cells: loop.game.board.cells.join("") };
}

for (const player of ["dellacherie", "bcts"]) {
  test(`${player} only makes moves the game accepts`, () => {
    const game = play(player, 1, 400);
    assert.equal(game.refused, 0);
    assert.ok(game.lines > 130, `${game.lines} lines`);
  });

  test(`${player} puts each piece where it chose to`, () => {
    const clock = fakeClock();
    const loop = new NetrisLoop({ seed: 3, scheduler: clock, player });
    for (let piece = 0; piece < 100; ++piece) {
      const { game } = loop;
      const move = chooseMove(game, WEIGHTS[player]);
      for (const name of move.commands) loop.command(name);
      assert.equal(key(shapeCells(game.curShape, game.curY, game.curX)), key(move.cells));
      game.tick();
    }
  });
}

test("every player that rates moves only makes moves the game accepts", () => {
  for (const [name, { choose }] of Object.entries(PLAYERS)) {
    if (choose) assert.equal(play(name, 2, 150).refused, 0, name);
  }
});

test("the same seed gives the same game", () => {
  for (const player of Object.keys(PLAYERS)) assert.deepEqual(play(player, 7, 150), play(player, 7, 150), player);
});

test("a piece moved by hand is planned again from where it is", () => {
  const clock = fakeClock();
  const loop = new NetrisLoop({ seed: 5, scheduler: clock, player: "bcts" });
  const robot = loop.createRobot();
  // Let the piece come fully into view, then push it aside before every answer.
  clock.advance(loop.game.speed * 4);
  const first = robot.timeStamp();
  assert.ok(first);
  loop.game.movePiece(0, -1) || loop.game.movePiece(0, 1);
  const commands = [];
  for (let next = robot.timeStamp(); next; next = robot.timeStamp()) {
    commands.push(next);
    assert.ok(loop.command(next));
    if (next === "Drop") break;
  }
  assert.equal(commands.at(-1), "Drop");
});

test("the autopilot can change its player during a game", () => {
  const clock = fakeClock();
  const loop = new NetrisLoop({ seed: 11, scheduler: clock });
  loop.toggleRobot();
  // Briefly each: the weakest of them would fill the board if left longer.
  for (let i = 0; i < Object.keys(PLAYERS).length * 20; ++i) {
    if (i % 20 === 0) loop.selectPlayer(Object.keys(PLAYERS)[i / 20]);
    clock.advance(loop.game.speed);
  }
  assert.equal(loop.player, Object.keys(PLAYERS).at(-1));
  assert.ok(!loop.game.gameOver);
});

test("the menus show no name with \"tris\" in it", () => {
  const shown = Object.keys(PLAYERS).map(shortName);
  assert.equal(new Set(shown).size, shown.length);
  for (const name of shown) assert.doesNotMatch(name, /tris/i);
});

test("every player has the year that the levels window shows", () => {
  for (const name of Object.keys(PLAYERS)) assert.match(year(name), /^(19|20)\d\d$/, name);
});
