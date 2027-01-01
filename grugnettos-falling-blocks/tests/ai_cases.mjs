// SPDX-License-Identifier: GPL-3.0-or-later
//
// Boards on which the players' ports are compared with their originals.

import { NetrisBoard, STANDARD_PIECES, shapeCells } from "../public/src/engine.js";
import { legalMoves } from "../public/src/moves.js";

export { STANDARD_PIECES, shapeCells };

export function generator(seed) {
  let state = (seed * 977 + 1) % 2147483647;
  return (n) => { state = (state * 48271) % 2147483647; return state % n; };
}

// Grids of 20 rows from the floor, 0 and 1, no row full: columns of random height
// with holes; every third one has rows one cell short of full. Low enough that
// every place can be reached from the top.
export function randomBoards(seed, count, maxHeight = 14) {
  const random = generator(seed);
  return Array.from({ length: count }, (_, number) => {
    const grid = Array.from({ length: 20 }, () => new Array(10).fill(0));
    const top = 1 + random(maxHeight);
    const holes = random(35);
    for (let col = 0; col < 10; ++col) {
      const height = random(top);
      for (let row = 0; row < height; ++row) if (random(100) >= holes) grid[row][col] = 1;
    }
    if (number % 3 === 0) {
      const rows = 1 + random(4);
      const gap = random(10);
      for (let row = 0; row < rows; ++row) for (let col = 0; col < 10; ++col) grid[row][col] = col === gap ? 0 : 1;
    }
    for (const row of grid) if (row.every(Boolean)) row[random(10)] = 0;
    return grid;
  });
}

// The game's legal moves for a piece that has just appeared over the grid.
export function movesOn(grid, shape) {
  const board = new NetrisBoard(10, 64, 20);
  grid.forEach((row, y) => row.forEach((cell, x) => cell && board.setBlock(y, x, 1)));
  let y = 24;
  while (!board.shapeVisible(shape, y, 5)) --y;
  return legalMoves(board, shape, y, 5);
}

export const cellsKey = (cells) => cells.map(([r, c]) => r * 10 + c).sort((a, b) => a - b).join();
export const rows = (grid) => grid.map((row) => row.map((c) => (c ? "#" : ".")).join(""));
export const toGrid = (lines) => lines.map((line) => [...line].map((c) => (c === "#" ? 1 : 0)));
