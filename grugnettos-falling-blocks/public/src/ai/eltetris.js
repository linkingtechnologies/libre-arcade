// SPDX-License-Identifier: GPL-3.0-or-later
//
// El-Tetris by Islam El-Ashi (2011): Dellacherie's kind of rating with weights
// found by particle swarm optimisation.
//
// Own implementation, not a port: El-Tetris's code is AGPL-3.0-or-later and none
// of it is here. The six features and their weights are those of the author's
// article, https://imake.ninja/el-tetris-an-improvement-on-pierre-dellacheries-algorithm/
// Where the article says less than the program does (how wells add up, the order
// of equally rated moves) the program's behaviour was looked at, and the port is
// compared with it by tests/oracle/eltetris.mjs.

import { bestMove, drawn, leftColumn, shapeKey } from "./common.js";

export const ELTETRIS_WEIGHTS = Object.freeze({
  landingHeight: -4.500158825082766,
  rowsEliminated: 3.4181268101392694,
  rowTransitions: -3.2178882868487753,
  columnTransitions: -9.348695305445199,
  holes: -7.899265427351652,
  wellSums: -3.3855972247263626,
});

// The orientations in the order they are tried.
const ORDER = new Map([
  [["#", "#", "#", "#"], ["####"]],
  [["#.", "##", "#."], [".#.", "###"], [".#", "##", ".#"], ["###", ".#."]],
  [["##", "##"]],
  [["#..", "###"], [".#", ".#", "##"], ["###", "..#"], ["##", "#.", "#."]],
  [["###", "#.."], ["#.", "#.", "##"], ["..#", "###"], ["##", ".#", ".#"]],
  [["#.", "##", ".#"], [".##", "##."]],
  [[".#", "##", "#."], ["##.", ".##"]],
].flatMap((piece) => piece.map((rows, index) => [shapeKey(drawn(rows)), index])));

// The features of a 20-row board (rows from the floor) after cells are placed and
// completed rows removed; null if the piece does not fit under the top.
export function eltetrisFeatures(grid, cells) {
  const height = 20;
  const width = 10;
  if (cells.some(([row]) => row >= height)) return null;
  const board = Array.from({ length: height }, (_, r) => grid[r].slice());
  for (const [r, c] of cells) board[r][c] = 1;
  const kept = board.filter((row) => !row.every(Boolean));
  const rowsEliminated = height - kept.length;
  while (kept.length < height) kept.push(new Array(width).fill(0));

  const rowsUsed = cells.map(([row]) => row);
  const landingHeight = (Math.min(...rowsUsed) + Math.max(...rowsUsed)) / 2;

  let rowTransitions = 0;
  for (const row of kept) {
    for (let c = 0; c <= width; ++c) {
      if ((c === 0 ? 1 : row[c - 1]) !== (c === width ? 1 : row[c])) rowTransitions++;
    }
  }

  // The floor counts as filled; above the top row nothing is counted.
  let columnTransitions = 0;
  let holes = 0;
  let wellSums = 0;
  for (let c = 0; c < width; ++c) {
    for (let r = 0; r < height; ++r) {
      if (kept[r][c] !== (r === 0 ? 1 : kept[r - 1][c])) columnTransitions++;
    }
    let filledAbove = false;
    let emptyBelow = new Array(height);
    for (let r = 0, run = 0; r < height; ++r) {
      run = kept[r][c] ? 0 : run + 1;
      emptyBelow[r] = run; // this cell and the empty ones under it
    }
    for (let r = height - 1; r >= 0; --r) {
      if (kept[r][c]) {
        filledAbove = true;
        continue;
      }
      if (filledAbove) holes++;
      // Each empty cell between two filled ones (walls count) adds itself and
      // every empty cell straight under it.
      if ((c === 0 || kept[r][c - 1]) && (c === width - 1 || kept[r][c + 1])) wellSums += emptyBelow[r];
    }
  }
  return { landingHeight, rowsEliminated, rowTransitions, columnTransitions, holes, wellSums };
}

export function eltetrisRate(grid, cells, weights = ELTETRIS_WEIGHTS) {
  const features = eltetrisFeatures(grid, cells);
  if (!features) return null;
  let total = 0;
  for (const name in weights) total += weights[name] * features[name];
  return total;
}

export function chooseEltetrisMove({ moves, grid }) {
  return bestMove(
    moves,
    (move) => eltetrisRate(grid, move.cells),
    (move) => [ORDER.get(shapeKey(move.cells)), leftColumn(move.cells)],
  );
}
