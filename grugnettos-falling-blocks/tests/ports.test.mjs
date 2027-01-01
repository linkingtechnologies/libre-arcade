// SPDX-License-Identifier: GPL-3.0-or-later
//
// The ports of the other players against the answers of their originals, saved
// by the programs in oracle/ (which need a compiler and rewrite these files).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { STANDARD_PIECES, cellsKey, movesOn, toGrid } from "./ai_cases.mjs";
import { NetrisGame } from "../public/src/engine.js";
import { bastetChooser, bastetPick, bastetScores, bastetType, bastetWell } from "../public/src/ai/bastet.js";
import { customName, customSearch } from "../public/src/ai/custom.js";
import { chooseEltetrisMove } from "../public/src/ai/eltetris.js";
import { ksirtetForm, ksirtetTries } from "../public/src/ai/ksirtet.js";
import { chooseLtrisMove } from "../public/src/ai/ltris.js";
import { nullpominoId, nullpominoThink } from "../public/src/ai/nullpomino.js";
import { chooseTetrisaiMove } from "../public/src/ai/tetrisai.js";

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url)));

// Runs answer(grid, shape, case) on each case and compares it with the saved one.
function check(name, answer) {
  test(`${name} answers as its original`, () => {
    const { boards, cases } = fixture(name);
    const grids = boards.map(toGrid);
    assert.ok(cases.length >= 100);
    for (const [board, piece, ...expected] of cases) {
      assert.deepEqual(answer(grids[board], STANDARD_PIECES[piece]), expected, `board ${board}, piece ${piece}`);
    }
  });
}

check("nullpomino", (grid, shape) => {
  const best = nullpominoThink(grid, nullpominoId(shape));
  return [[best.x, best.y, best.rt, best.xSub, best.ySub, best.rtSub, best.pts].join(" ")];
});

// JSON has no Infinity: a turn that fits nowhere is saved with a null score.
check("custom", (grid, shape) => [JSON.parse(JSON.stringify(customSearch(grid, customName(shape))))]);

check("ksirtet", (grid, shape) => {
  const tries = ksirtetTries(grid, ksirtetForm(shape));
  const best = tries.reduce((a, b) => (b.value > a.value ? b : a));
  return [`${tries.map((t) => t.value).join(" ")} | ${best.turn} ${best.shift} ${best.value}`];
});


// These three save the place chosen and its score.
for (const [name, choose] of [["tetrisai", chooseTetrisaiMove], ["eltetris", chooseEltetrisMove], ["ltris", chooseLtrisMove]]) {
  check(name, (grid, shape) => {
    const move = choose({ moves: movesOn(grid, shape), grid });
    return [cellsKey(move.cells), move.value];
  });
}

test("Bastet scores and picks pieces as its original", () => {
  const { boards, cases } = fixture("bastet");
  for (const [board, draws, expected] of cases) {
    const scores = bastetScores(bastetWell(toGrid(boards[board])));
    let used = 0;
    assert.equal(`${scores.join(" ")} | ${bastetPick(scores, () => draws[used++])}`, expected, `board ${board}`);
  }
});

test("with Bastet dealing, the game starts kindly and goes on", () => {
  const game = new NetrisGame({ seed: 1, chooser: bastetChooser((max) => 0 % max) });
  assert.ok([1, 3, 4, 6].includes(bastetType(game.curShape)), "I, J, L or T");
  for (let tick = 0; tick < 100; ++tick) game.tick();
  assert.ok(game.pieceSerial > 1);
});
