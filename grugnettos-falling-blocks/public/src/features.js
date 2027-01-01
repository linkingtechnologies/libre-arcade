// SPDX-License-Identifier: GPL-3.0-or-later
//
// The eight board features of BCTS (Thiery and Scherrer, 2009). The first six
// are Pierre Dellacherie's (2003). Their definitions here are those of
// PyTetris (tetris/board.py at commit a60475c89ed0fd9666c6e0f1df42c63f62a5b2aa,
// https://github.com/janmaltel/pytetris), rewritten in JavaScript rather than
// transcribed; tests/features.test.mjs compares the numbers with its own.
//
// PyTetris is distributed under the MIT License:
//
// Copyright (c) 2019 janmaltel
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

// Where a piece lands is judged on a grid of rows counted from the floor:
// grid[row][column] is 1 for a filled cell. "cells" are the [row, column] pairs
// of the piece, not yet in the grid. Returns the number of rows it completes and
// the features of the board that is left.
export function placementFeatures(grid, cells) {
  const height = grid.length;
  const width = grid[0].length;
  const filled = grid.map((row) => row.slice());
  for (const [row, column] of cells) filled[row][column] = 1;

  const full = filled.map((row) => row.every(Boolean));
  const board = filled.filter((row, index) => !full[index]);
  const lines = height - board.length;
  while (board.length < height) board.push(new Array(width).fill(0));

  const features = {
    // Middle of the piece, counted from row 0, before any row is removed.
    landingHeight: (Math.min(...cells.map(([row]) => row)) + Math.max(...cells.map(([row]) => row))) / 2,
    // Rows completed, times the cells of the piece that went with them.
    erodedCells: lines * cells.filter(([row]) => full[row]).length,
    rowTransitions: 0,
    columnTransitions: 0,
    holes: 0,
    cumulativeWells: 0,
    holeDepth: 0,
    rowsWithHoles: 0,
  };

  // Both side walls count as filled, on the empty rows too.
  for (const row of board) {
    let previous = 1;
    for (const cell of row) {
      if (cell !== previous) features.rowTransitions++;
      previous = cell;
    }
    if (!previous) features.rowTransitions++;
  }

  const holeRows = new Set();
  for (let column = 0; column < width; ++column) {
    // The floor counts as filled, the space above the board as empty.
    let previous = 1;
    let top = 0;
    for (let row = 0; row < height; ++row) {
      const cell = board[row][column];
      if (cell !== previous) features.columnTransitions++;
      previous = cell;
      if (cell) top = row + 1;
    }
    if (previous) features.columnTransitions++;

    let cellsAbove = 0;
    for (let row = top - 1; row >= 0; --row) {
      if (board[row][column]) cellsAbove++;
      else {
        features.holes++;
        features.holeDepth += cellsAbove;
        holeRows.add(row);
      }
    }

    // A well cell is empty between two filled cells, covered or not; each one
    // adds its position in the unbroken run it belongs to: 1, 2, 3...
    let run = 0;
    for (let row = 0; row < height; ++row) {
      const left = column === 0 || board[row][column - 1];
      const right = column === width - 1 || board[row][column + 1];
      run = !board[row][column] && left && right ? run + 1 : 0;
      features.cumulativeWells += run;
    }
  }
  features.rowsWithHoles = holeRows.size;

  return { lines, features };
}
