// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The 200 built-in puzzles, checked by code of our own and solved by the translated solver.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newGame } from '../tools/scenarios.mjs';

const game = newGame(0, 1);
const { P } = game;
const { SGG, SGP, SGSudoku } = P;

function load(index) {
  const solution = P.fetch_selected_puzzle(index);
  const sg = new SGSudoku();
  SGG.sg = sg;
  sg.load_sg_sudoku(solution);
  sg.make_dic();
  return sg;
}

/** The runs of white cells, across and down, with the sum written before each. */
function strips(cells) {
  const found = [];
  for (const [step, sum] of [
    [1, 'sum_across_given'],
    [SGG.LENX, 'sum_down_given'],
  ])
    cells.forEach((cell, i) => {
      if (cell.type === SGG.TYPE_SOLVE_ME || !(cells[i + step]?.type === SGG.TYPE_SOLVE_ME)) return;
      const run = [];
      for (let k = i + step; cells[k]?.type === SGG.TYPE_SOLVE_ME; k += step) run.push(cells[k]);
      found.push({ sum: cell[sum], run });
    });
  return found;
}

test('there are 200 puzzles', () => {
  assert.equal(SGP.PUZZLES.length, 200);
});

test('every stored solution obeys the rules of Kakuro', () => {
  for (let index = 0; index < SGP.PUZZLES.length; index++) {
    const sg = load(index);
    const all = strips(sg.sg_sudoku);
    assert.ok(all.length > 0);
    for (const { sum, run } of all) {
      const digits = run.map((c) => c.solution);
      assert.equal(new Set(digits).size, digits.length, `puzzle ${index}: a repeated digit`);
      assert.ok(digits.every((d) => d >= 1 && d <= 9), `puzzle ${index}: not a digit`);
      assert.equal(digits.reduce((a, b) => a + b, 0), sum, `puzzle ${index}: wrong sum`);
    }
  }
});

test('the solver finds the stored solution of every puzzle', () => {
  for (let index = 0; index < SGP.PUZZLES.length; index++) {
    const sg = load(index);
    assert.equal(sg.solve_sg_sudoku(true), SGG.SOLVED, `puzzle ${index} not solved`);
    for (const cell of sg.sg_sudoku.filter((c) => c.type === SGG.TYPE_SOLVE_ME))
      assert.equal(cell.guess, cell.solution, `puzzle ${index}`);
  }
});
