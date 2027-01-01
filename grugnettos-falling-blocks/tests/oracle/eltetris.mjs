// SPDX-License-Identifier: GPL-3.0-or-later
//
// Runs El-Tetris's own program and compares the move it picks, and the value it
// gives it, with this port's. El-Tetris is AGPL-3.0-or-later and is not kept in
// this repository: point the script at the src/ folder of a checkout of
// https://github.com/ielashi/eltetris (commit 55fce0c8974173024350ca487d0447dae31a94ff).
//
//   node tests/oracle/eltetris.mjs <src>            compare many boards
//   node tests/oracle/eltetris.mjs <src> --write    rewrite the test fixtures
//
// The fixtures hold only places and numbers.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cellsKey, movesOn, randomBoards, rows, STANDARD_PIECES } from "../ai_cases.mjs";
import { chooseEltetrisMove } from "../../public/src/ai/eltetris.js";

const folder = process.argv[2];
if (!folder) throw new Error("usage: node tests/oracle/eltetris.mjs <eltetris src folder> [--write]");
const source = ["pieces.js", "features.js", "eltetris.js"].map((n) => readFileSync(join(folder, n), "utf8")).join("\n");
const { ElTetris, PIECES } = new Function(`${source}\nreturn { ElTetris, PIECES };`)();

// El-Tetris's number for each of the game's pieces.
const INDEX = [0, 2, 4, 3, 1, 5, 6];

function original(grid, index) {
  const game = new ElTetris(10, 20);
  game.board = grid.map((row) => row.reduce((bits, cell, x) => bits | (cell << x), 0));
  const picked = game.pickMove(PIECES[index]);
  const last = game.playMove(game.board.slice(), picked.orientation, picked.column);
  const cells = last.piece.flatMap((bits, r) =>
    [...Array(10).keys()].filter((x) => bits & (1 << x)).map((x) => [last.landing_height + r, x]));
  const after = game.board.slice();
  return { cells: cellsKey(cells), value: game.evaluateBoard(game.playMove(after, picked.orientation, picked.column), after) };
}

const write = process.argv.includes("--write");
const boards = randomBoards(2011, write ? 100 : 3000);
const cases = [];
let differences = 0;
boards.forEach((grid, number) => {
  STANDARD_PIECES.forEach((shape, piece) => {
    const theirs = original(grid, INDEX[piece]);
    const mine = chooseEltetrisMove({ moves: movesOn(grid, shape), grid });
    if (cellsKey(mine.cells) !== theirs.cells || mine.value !== theirs.value) differences++;
    cases.push([number, piece, theirs.cells, theirs.value]);
  });
});
if (write) {
  writeFileSync(new URL("../fixtures/eltetris.json", import.meta.url), `${JSON.stringify({ boards: boards.map(rows), cases })}\n`);
}
console.log(`${boards.length} boards, ${cases.length} choices, ${differences} differences`);
if (differences) process.exitCode = 1;
