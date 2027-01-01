// SPDX-License-Identifier: GPL-3.0-or-later
//
// Runs tetrisai's own files from reference/tetrisai/ and compares the piece it
// places, and the score it gives that place, with the port's.
//
//   node tests/oracle/tetrisai.mjs            compare many boards
//   node tests/oracle/tetrisai.mjs --write    rewrite the test fixtures instead

import { readFileSync, writeFileSync } from "node:fs";
import { cellsKey, movesOn, randomBoards, rows, STANDARD_PIECES } from "../ai_cases.mjs";
import { chooseTetrisaiMove } from "../../public/src/ai/tetrisai.js";

const source = ["grid.js", "piece.js", "ai.js"]
  .map((name) => readFileSync(new URL(`../../reference/tetrisai/js/${name}`, import.meta.url), "utf8")).join("\n");
const { AI, Grid, Piece } = new Function(`${source}\nreturn { AI, Grid, Piece };`)();
const ai = new AI({ heightWeight: 0.510066, linesWeight: 0.760666, holesWeight: 0.35663, bumpinessWeight: 0.184483 });

function original(grid, index) {
  const board = new Grid(22, 10);
  grid.forEach((row, y) => row.forEach((cell, x) => { board.cells[21 - y][x] = cell; }));
  const { piece, score } = ai._best(board, [Piece.fromIndex(index)], 0);
  while (piece.moveDown(board));
  const cells = piece.cells.flatMap((line, r) =>
    line.flatMap((cell, c) => (cell ? [[21 - (piece.row + r), piece.column + c]] : [])));
  return { cells: cellsKey(cells), score };
}

// Piece.fromIndex's number for each of the game's pieces: O J L Z S T I there.
const INDEX = [6, 0, 2, 1, 5, 4, 3];

const write = process.argv.includes("--write");
const cases = [];
let differences = 0;
const boards = randomBoards(2023, write ? 100 : 3000);
for (const grid of boards) {
  STANDARD_PIECES.forEach((shape, piece) => {
    const theirs = original(grid, INDEX[piece]);
    const mine = chooseTetrisaiMove({ moves: movesOn(grid, shape), grid });
    if (cellsKey(mine.cells) !== theirs.cells || mine.value !== theirs.score) differences++;
    cases.push([cases.length / 7 | 0, piece, theirs.cells, theirs.score]);
  });
}
if (write) {
  const text = JSON.stringify({ boards: boards.map(rows), cases });
  writeFileSync(new URL("../fixtures/tetrisai.json", import.meta.url), `${text}\n`);
}
console.log(`${boards.length} boards, ${cases.length} choices, ${differences} differences`);
if (differences) process.exitCode = 1;
