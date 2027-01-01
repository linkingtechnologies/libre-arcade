// SPDX-License-Identifier: GPL-3.0-or-later
//
// Port of the computer player of KSirtet (KDE games 2.2.2), in
// reference/ksirtet/: AIPiece and the elements of ai.cpp that are switched on,
// with the piece and board rules they run on (gtetris.cpp, gpiece.cpp,
// piece.cpp, board.cpp).
//
//     Copyright (c) 1995       Eirik ENG
//     Copyright (c) 1996-2001  Nicolas HADACEK (hadacek@kde.org)
//
// GNU General Public License, version 2 or (at your option) any later version.

import { shapeCells } from "../engine.js";
import { shapeKey } from "./common.js";

const WIDTH = 10;
export const KSIRTET_HEIGHT = 22;

// TL_FORMS: [i, j] of each block around the piece's centre, j growing downwards,
// and the number of configurations.
export const KSIRTET_FORMS = [
  { cells: [[0, -1], [0, 0], [-1, 0], [-1, 1]], turns: 2 }, // red broken line
  { cells: [[0, -1], [0, 0], [1, 0], [1, 1]], turns: 2 }, // green broken line
  { cells: [[0, -1], [0, 0], [0, 1], [0, 2]], turns: 2 }, // blue line
  { cells: [[-1, 0], [0, 0], [1, 0], [0, -1]], turns: 4 }, // orange T
  { cells: [[-1, 0], [0, 0], [-1, 1], [0, 1]], turns: 1 }, // violet square
  { cells: [[-1, -1], [0, -1], [0, 0], [0, 1]], turns: 4 }, // backward L
  { cells: [[1, -1], [0, -1], [0, 0], [0, 1]], turns: 4 }, // real L
];

const turnLeft = (cells) => cells.map(([i, j]) => [j, -i]);
const turnRight = (cells) => cells.map(([i, j]) => [-j, i]);

const FORM_OF = new Map(KSIRTET_FORMS.flatMap((form, n) => {
  let cells = form.cells;
  return [0, 1, 2, 3].map(() => {
    const entry = [shapeKey(cells.map(([i, j]) => [-j, i])), n];
    cells = turnLeft(cells);
    return entry;
  });
}));

export const ksirtetForm = (shape) => FORM_OF.get(shapeKey(shapeCells(shape, 0, 0)));

// The elements with a coefficient: full lines +50, occupied lines -2, holes -2.
// Peak-to-peak, mean height and spaces are off.
function rate(rows, landed) {
  const board = rows.map((row) => row.slice());
  for (const [r, c] of landed) board[r][c] = 1;
  const removed = board.filter((row) => row.every(Boolean)).length;
  // Clearing a line also closes any empty row below the stack (afterRemove()).
  // Play never makes one.
  const kept = removed ? board.filter((row) => row.some(Boolean) && !row.every(Boolean)) : board;

  let occupied = 0;
  let holes = 0;
  for (let c = 0; c < WIDTH; ++c) {
    let top = kept.length - 1;
    while (top >= 0 && !kept[top][c]) top--;
    occupied = Math.max(occupied, top + 1);
    for (let r = top - 1; r >= 0; --r) if (!kept[r][c]) holes++;
  }
  return removed * 50 - occupied * 2 - holes * 2;
}

// Every try of AI::think(), in its order. grid: rows from the floor.
export function ksirtetTries(grid, form) {
  const rows = Array.from({ length: KSIRTET_HEIGHT }, (_, r) =>
    (grid[r] ? grid[r].slice() : new Array(WIDTH).fill(0)));
  const spawn = KSIRTET_FORMS[form].cells;
  const minI = Math.min(...spawn.map((b) => b[0]));
  const width = Math.max(...spawn.map((b) => b[0])) - minI + 1;
  const startCol = Math.floor((WIDTH - width) / 2) - minI;
  const startLine = KSIRTET_HEIGHT - 1 + Math.min(...spawn.map((b) => b[1]));
  const fits = (cells, col, line) => cells.every(([i, j]) =>
    col + i >= 0 && col + i < WIDTH && line - j >= 0 && line - j < KSIRTET_HEIGHT && !rows[line - j][col + i]);

  const tries = [];
  // One turn more than there are configurations, and only as many columns as
  // the unturned piece could use.
  for (let turn = 0; turn <= KSIRTET_FORMS[form].turns; ++turn) {
    for (let position = 0; position <= WIDTH - width; ++position) {
      let cells = spawn;
      let col = startCol;
      let line = startLine;
      // At the very top a turn that would stick out is refused.
      for (let i = 0; i < (turn === 3 ? 1 : turn); ++i) {
        const turned = turn === 3 ? turnRight(cells) : turnLeft(cells);
        if (fits(turned, col, line)) cells = turned;
      }
      const shift = position - col - minI;
      const step = Math.sign(shift);
      for (let i = 0; i < Math.abs(shift) && fits(cells, col + step, line); ++i) col += step;
      while (fits(cells, col, line - 1)) line--;
      const landed = cells.map(([i, j]) => [line - j, col + i]);
      tries.push({ turn, shift, cells: landed, value: rate(rows, landed) });
    }
  }
  return tries;
}

const cellsKey = (cells) => cells.map(([r, c]) => r * WIDTH + c).sort((a, b) => a - b).join();

export function chooseKsirtetMove({ moves, grid }, game) {
  const byCells = new Map(moves.map((move) => [cellsKey(move.cells), move]));
  let best = null;
  for (const attempt of ksirtetTries(grid, ksirtetForm(game.curShape))) {
    const move = byCells.get(cellsKey(attempt.cells));
    // setPoints() keeps the first of equals.
    if (move && (!best || attempt.value > best.value)) best = { ...move, value: attempt.value };
  }
  return best;
}
