// SPDX-License-Identifier: GPL-3.0-or-later
//
// Port of the player of tetrisai by Yiyuan Lee (js/ai.js and js/grid.js), in
// reference/tetrisai/. MIT License:
//
// Copyright (c) 2017 Yiyuan Lee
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

import { bestMove, drawn, leftColumn, place, shapeKey } from "./common.js";

// game_manager.js
export const TETRISAI_WEIGHTS = Object.freeze({ height: 0.510066, lines: 0.760666, holes: 0.35663, bumpiness: 0.184483 });

// Piece.fromIndex, then rotateCells (a quarter turn clockwise in a square).
const SPAWNS = [
  ["##", "##"],
  ["#..", "###", "..."],
  ["..#", "###", "..."],
  ["##.", ".##", "..."],
  [".##", "##.", "..."],
  [".#.", "###", "..."],
  ["....", "####", "....", "...."],
];
const turn = (rows) => rows.map((_, r) => rows.map((__, c) => rows[rows.length - 1 - c][r]).join(""));

// The first turn count that gives each figure: the order ai.js tries them in.
const TURNS = new Map();
for (let rows of SPAWNS) {
  for (let rotation = 0; rotation < 4; ++rotation) {
    const key = shapeKey(drawn(rows));
    if (!TURNS.has(key)) TURNS.set(key, rotation);
    rows = turn(rows);
  }
}

// The score of a grid with the piece in it, completed rows not yet removed.
export function tetrisaiScore(grid, weights = TETRISAI_WEIGHTS) {
  const columns = grid[0].length;
  const heights = [];
  let holes = 0;
  for (let c = 0; c < columns; ++c) {
    let height = grid.length;
    while (height > 0 && !grid[height - 1][c]) height--;
    heights.push(height);
    for (let r = 0; r < height; ++r) if (!grid[r][c]) holes++;
  }
  const aggregate = heights.reduce((a, b) => a + b, 0);
  let bumpiness = 0;
  for (let c = 0; c < columns - 1; ++c) bumpiness += Math.abs(heights[c] - heights[c + 1]);
  const lines = grid.filter((row) => row.every(Boolean)).length;
  return -weights.height * aggregate + weights.lines * lines - weights.holes * holes - weights.bumpiness * bumpiness;
}

export function chooseTetrisaiMove({ moves, grid }) {
  return bestMove(
    moves,
    (move) => tetrisaiScore(place(grid, move.cells)),
    (move) => [TURNS.get(shapeKey(move.cells)), leftColumn(move.cells)],
  );
}
