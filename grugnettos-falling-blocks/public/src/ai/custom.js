// SPDX-License-Identifier: GPL-3.0-or-later
//
// Port of the computer defender of Custom Tetris, in reference/custom-tetris/:
// Game.AI.findBestPosition and findBestPositionRotation (ai.js) and the score
// of Game.Pit (pit.js). BSD 3-Clause License:
//
//     Copyright (c) 2005-2012, Ondrej Zara
//     All rights reserved.
//
//     Redistribution and use in source and binary forms, with or without
//     modification, are permitted provided that the following conditions are met:
//
//         * Redistributions of source code must retain the above copyright
//           notice, this list of conditions and the following disclaimer.
//         * Redistributions in binary form must reproduce the above copyright
//           notice, this list of conditions and the following disclaimer in the
//           documentation and/or other materials provided with the distribution.
//         * Neither the name of Ondrej Zara nor the names of its contributors may
//           be used to endorse or promote products derived from this software
//           without specific prior written permission.
//
//     THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
//     AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
//     IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
//     ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE
//     LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
//     CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
//     SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
//     INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
//     CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
//     ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
//     POSSIBILITY OF SUCH DAMAGE.

import { shapeCells } from "../engine.js";
import { shapeKey } from "./common.js";

const WIDTH = 10;
const DEPTH = 20;

// Game.Piece.DEF, the seven usual pieces: [x, y] around the point they turn on,
// y growing upwards.
export const CUSTOM_PIECES = {
  o: [[0, 0], [-1, 0], [0, -1], [-1, -1]],
  i: [[0, 0], [-1, 0], [1, 0], [-2, 0]],
  s: [[0, 0], [1, 0], [0, -1], [-1, -1]],
  z: [[0, 0], [-1, 0], [0, -1], [1, -1]],
  l: [[0, 0], [-1, 0], [1, 0], [-1, -1]],
  j: [[0, 0], [-1, 0], [1, 0], [1, -1]],
  t: [[0, 0], [-1, 0], [1, 0], [0, -1]],
};

// rotate(1), i times.
export function customTurned(name, times) {
  let cells = CUSTOM_PIECES[name];
  for (let i = 0; i < times; ++i) cells = cells.map(([x, y]) => [-y, x]);
  return cells;
}

const NAME_OF = new Map(Object.keys(CUSTOM_PIECES).flatMap((name) =>
  [0, 1, 2, 3].map((i) => [shapeKey(customTurned(name, i).map(([x, y]) => [y, x])), name])));

export const customName = (shape) => NAME_OF.get(shapeKey(shapeCells(shape, 0, 0)));

const taken = (grid, x, y) => Boolean(grid[y]?.[x]);
const fits = (grid, cells, x, y) => cells.every(([dx, dy]) =>
  x + dx >= 0 && x + dx < WIDTH && y + dy >= 0 && !taken(grid, x + dx, y + dy));

// Pit.drop() and Pit.getScore() on a copy. grid: rows from the floor.
function scoreAfter(grid, landed) {
  const height = Math.max(grid.length, DEPTH + 4);
  let rows = Array.from({ length: height }, (_, y) => (grid[y] ? grid[y].slice() : new Array(WIDTH).fill(0)));
  for (const [x, y] of landed) rows[y][x] = 1;

  const full = (row, y) => y < DEPTH && row.every(Boolean);
  const kept = rows.filter((row, y) => !full(row, y));
  const cleared = rows.length - kept.length;
  if (cleared) rows = [...kept, ...Array.from({ length: cleared }, () => new Array(WIDTH).fill(0))];

  let cells = 0;
  let holes = 0;
  let weight = 0;
  const cols = new Array(WIDTH).fill(0);
  for (let y = 0; y < rows.length; ++y) {
    for (let x = 0; x < WIDTH; ++x) {
      if (!rows[y][x]) continue;
      cells++;
      weight += y + 1;
      if (y > 0 && !rows[y - 1][x]) holes++;
      // Above the pit a cell raises its column only after a row was cleared.
      if (y < DEPTH || cleared) cols[x] = Math.max(cols[x], y + 1);
    }
  }
  let slope = 0;
  let maxslope = 0;
  for (let x = 0; x < WIDTH - 1; ++x) {
    const diff = Math.abs(cols[x] - cols[x + 1]);
    slope += diff;
    maxslope = Math.max(maxslope, diff);
  }
  return 20 * holes + Math.max(...cols) + cells + maxslope + slope + weight;
}

// Where the piece comes to rest, shifted to column x at the top and dropped.
export function customLanding(grid, cells, x) {
  let y = DEPTH - 1;
  while (fits(grid, cells, x, y - 1)) y--;
  return cells.map(([dx, dy]) => [x + dx, y + dy]);
}

// findBestPositionRotation(), up to its two random picks: the turns that reach
// the lowest score, each with all its equally good columns. can(cells) says
// whether the game can put the piece there.
export function customSearch(grid, name, can = () => true) {
  let best = Infinity;
  let turns = [];
  for (let rotation = 0; rotation < 4; ++rotation) {
    const cells = customTurned(name, rotation);
    let x = WIDTH / 2;
    while (fits(grid, cells, x, DEPTH - 1)) x--;
    x++;
    let score = Infinity;
    let columns = [];
    for (; fits(grid, cells, x, DEPTH - 1); ++x) {
      const landed = customLanding(grid, cells, x);
      if (!can(landed)) continue;
      const value = scoreAfter(grid, landed);
      if (value < score) {
        score = value;
        columns = [];
      }
      if (value === score) columns.push(x);
    }
    if (score < best) {
      best = score;
      turns = [];
    }
    if (score === best) turns.push({ rotation, score, columns });
  }
  return turns;
}

const cellsKey = (cells) => cells.map(([r, c]) => r * WIDTH + c).sort((a, b) => a - b).join();

export function chooseCustomMove({ moves, grid }, game, random = Math.random) {
  const byCells = new Map(moves.map((move) => [cellsKey(move.cells), move]));
  const moveFor = (landed) => byCells.get(cellsKey(landed.map(([x, y]) => [y, x])));
  const name = customName(game.curShape);
  const pick = (list) => list[Math.floor(random() * list.length)];

  const turns = customSearch(grid, name, moveFor).filter((turn) => turn.columns.length);
  if (!turns.length) return null;
  const turn = pick(turns);
  const move = moveFor(customLanding(grid, customTurned(name, turn.rotation), pick(turn.columns)));
  return { ...move, value: -turn.score };
}
