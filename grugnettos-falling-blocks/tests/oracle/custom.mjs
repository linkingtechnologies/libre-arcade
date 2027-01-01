// SPDX-License-Identifier: GPL-3.0-or-later
//
// Runs Custom Tetris's own ai.js, pit.js and piece.js, from
// reference/custom-tetris/, and compares their answers with the port's.
//
//   node tests/oracle/custom.mjs            compare many boards
//   node tests/oracle/custom.mjs --write    rewrite the test fixtures instead

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createContext, runInContext } from "node:vm";
import { randomBoards, rows, STANDARD_PIECES } from "../ai_cases.mjs";
import { customName, customSearch } from "../../public/src/ai/custom.js";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const context = createContext({});
for (const file of ["game", "xy", "cell", "piece", "pit", "ai"]) {
  runInContext(readFileSync(at(`../../reference/custom-tetris/js/${file}.js`), "utf8"), context);
}
// The two random picks answer with the whole list, so every tie can be checked.
runInContext(`
  Array.prototype.random = function() { return this.slice(); };
  function answer(rows, type) {
    var pit = new Game.Pit();
    for (var y = 0; y < rows.length; y++) {
      for (var x = 0; x < Game.WIDTH; x++) {
        if (rows[y][x] != "#") { continue; }
        var xy = new XY(x, y);
        pit.cells[xy] = new Game.Cell(xy, "o");
        if (y < Game.DEPTH) { pit.rows[y]++; pit.cols[x] = Math.max(pit.cols[x], y+1); }
      }
    }
    var turns = Game.AI.findBestPositionRotation(pit, new Game.Piece(type));
    return JSON.stringify(turns.map(function(t) { return { rotation: t.rotation, score: t.score, columns: t.x }; }));
  }
`, context);

const write = process.argv.includes("--write");
const boards = randomBoards(2005, write ? 100 : 3000, 17);
let differences = 0;
let choices = 0;
const cases = [];
boards.forEach((grid, number) => {
  const text = rows(grid);
  STANDARD_PIECES.forEach((shape, piece) => {
    const name = customName(shape);
    const theirs = context.answer(text, name);
    // JSON turns the score of a turn that fits nowhere into null, on both sides.
    if (theirs !== JSON.stringify(customSearch(grid, name))) differences++;
    choices++;
    cases.push([number, piece, JSON.parse(theirs)]);
  });
});
if (write) {
  writeFileSync(at("../fixtures/custom.json"), `${JSON.stringify({ boards: boards.map(rows), cases })}\n`);
}
console.log(`${boards.length} boards, ${choices} choices, ${differences} differences`);
if (differences) process.exitCode = 1;
