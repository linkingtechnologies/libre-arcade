// SPDX-License-Identifier: GPL-3.0-or-later
//
// Port of BasicAI, the basic computer player of NullpoMino, in
// reference/nullpomino/: thinkBestPosition(), thinkMain() and the measures of
// Field.java they use. BSD 3-Clause License:
//
//     Copyright (c) 2010, NullNoname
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
//         * Neither the name of NullNoname nor the names of its
//           contributors may be used to endorse or promote products derived from
//           this software without specific prior written permission.
//
//     THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
//     AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
//     IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
//     ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE
//     LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
//     CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
//     SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
//     INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
//     CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
//     ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
//     POSSIBILITY OF SUCH DAMAGE.

import { shapeCells } from "../engine.js";
import { shapeKey } from "./common.js";

// Piece.DEFAULT_PIECE_DATA_X and _Y, ids 0 to 6: I L O Z T J S. Cells of each of
// the four directions in the piece's box, y growing downwards.
const DATA_X = [
  [[0, 1, 2, 3], [2, 2, 2, 2], [3, 2, 1, 0], [1, 1, 1, 1]],
  [[2, 2, 1, 0], [2, 1, 1, 1], [0, 0, 1, 2], [0, 1, 1, 1]],
  [[0, 1, 1, 0], [1, 1, 0, 0], [1, 0, 0, 1], [0, 0, 1, 1]],
  [[0, 1, 1, 2], [2, 2, 1, 1], [2, 1, 1, 0], [0, 0, 1, 1]],
  [[1, 0, 1, 2], [2, 1, 1, 1], [1, 2, 1, 0], [0, 1, 1, 1]],
  [[0, 0, 1, 2], [2, 1, 1, 1], [2, 2, 1, 0], [0, 1, 1, 1]],
  [[2, 1, 1, 0], [2, 2, 1, 1], [0, 1, 1, 2], [0, 0, 1, 1]],
];
const DATA_Y = [
  [[1, 1, 1, 1], [0, 1, 2, 3], [2, 2, 2, 2], [3, 2, 1, 0]],
  [[0, 1, 1, 1], [2, 2, 1, 0], [2, 1, 1, 1], [0, 0, 1, 2]],
  [[0, 0, 1, 1], [0, 1, 1, 0], [1, 1, 0, 0], [1, 0, 0, 1]],
  [[0, 0, 1, 1], [0, 1, 1, 2], [2, 2, 1, 1], [2, 1, 1, 0]],
  [[0, 1, 1, 1], [1, 0, 1, 2], [2, 1, 1, 1], [1, 2, 1, 0]],
  [[0, 1, 1, 1], [0, 0, 1, 2], [2, 1, 1, 1], [2, 2, 1, 0]],
  [[0, 0, 1, 1], [2, 1, 1, 0], [2, 2, 1, 1], [0, 1, 1, 2]],
];
const PIECE_T = 4;
const WIDTH = 10;
const HEIGHT = 20;
const HIDDEN = 3;

const ID_OF = new Map(DATA_X.flatMap((directions, id) => directions.map((xs, rt) =>
  [shapeKey(xs.map((x, i) => [-DATA_Y[id][rt][i], x])), id])));

export const nullpominoId = (shape) => ID_OF.get(shapeKey(shapeCells(shape, 0, 0)));

// Cells of piece id at (x, y) of its box, as this game counts them: rows from the
// floor, NullpoMino's row 0 being the top visible one.
export const nullpominoCells = (id, x, y, rt) =>
  DATA_X[id][rt].map((dx, i) => [HEIGHT - 1 - (y + DATA_Y[id][rt][i]), x + dx]);

// field[y] for y from -HIDDEN to HEIGHT - 1, as Field has it.
const emptyRow = () => new Array(WIDTH).fill(0);

function collides(field, id, x, y, rt) {
  return DATA_X[id][rt].some((dx, i) => {
    const cx = x + dx;
    const cy = y + DATA_Y[id][rt][i];
    if (cx < 0 || cx >= WIDTH || cy >= HEIGHT) return true;
    // Above the hidden rows nothing is in the way.
    return cy >= -HIDDEN && field[cy + HIDDEN][cx] !== 0;
  });
}

const filled = (field, x, y) =>
  x >= 0 && x < WIDTH && y >= -HIDDEN && y < HEIGHT && field[y + HIDDEN][x] !== 0;

// getHighestBlockY(), of the field or of one column.
function highest(field, x) {
  for (let y = -HIDDEN; y < HEIGHT; ++y) {
    if (x === undefined ? field[y + HIDDEN].some(Boolean) : filled(field, x, y)) return y;
  }
  return HEIGHT;
}

// isHoleBelow(): under the floor counts as empty.
const holeBelow = (field, x, y) => filled(field, x, y) && !filled(field, x, y + 1);

function holes(field) {
  let count = 0;
  const top = highest(field);
  for (let x = 0; x < WIDTH; ++x) {
    let same = false;
    for (let y = top; y < HEIGHT; ++y) {
      if (holeBelow(field, x, y)) same = true;
      else if (same && !filled(field, x, y)) count++;
      else same = false;
    }
  }
  return count;
}

function lids(field) {
  let blocks = 0;
  const top = highest(field);
  for (let x = 0; x < WIDTH; ++x) {
    let count = 0;
    for (let y = top; y < HEIGHT - 1; ++y) {
      if (holeBelow(field, x, y)) {
        blocks += count + 1;
        count = 0;
      } else if (filled(field, x, y)) count++;
    }
  }
  return blocks;
}

// getTotalValleyNeedIPiece(): columns with a slot three or more deep.
function valleys(field) {
  let total = 0;
  for (let x = 0; x < WIDTH; ++x) {
    let depth = 0;
    for (let y = Math.min(highest(field, x - 1), highest(field, x), highest(field, x + 1)); y < HEIGHT; ++y) {
      const left = x <= 0 || filled(field, x - 1, y);
      const right = x >= WIDTH - 1 || filled(field, x + 1, y);
      if (left && !filled(field, x, y) && right) depth++;
    }
    if (depth >= 3) total++;
  }
  return total;
}

// isTSpinSpot(): three of the four corners of the box taken; walls count.
function tspinSpot(field, x, y) {
  const taken = (cx, cy) => cx < 0 || cx >= WIDTH || cy >= HEIGHT || cy < -HIDDEN || field[cy + HIDDEN][cx] !== 0;
  return [[0, 0], [2, 0], [0, 2], [2, 2]].filter(([dx, dy]) => taken(x + dx, y + dy)).length >= 3;
}

// thinkMain(). field is not changed.
export function thinkMain(field, id, x, y, rt, rtOld, depth) {
  let pts = 0;
  // Asked without a direction, so about the piece as it appeared (direction 0),
  // whatever rt is being rated. Kept.
  if (collides(field, id, x - 1, y, 0)) pts += 1;
  if (collides(field, id, x + 1, y, 0)) pts += 1;
  if (collides(field, id, x, y - 1, 0)) pts += 100;

  const holeBefore = holes(field);
  const lidBefore = lids(field);
  const valleyBefore = valleys(field);
  const heightBefore = highest(field);
  const tspin = id === PIECE_T && rtOld !== -1 && tspinSpot(field, x, y);

  let after = field.map((row) => row.slice());
  let placed = false;
  for (let i = 0; i < 4; ++i) {
    const cx = x + DATA_X[id][rt][i];
    const cy = y + DATA_Y[id][rt][i];
    if (cy >= -HIDDEN && cx >= 0 && cx < WIDTH && cy < HEIGHT) after[cy + HIDDEN][cx] = 1;
    if (cy >= 0) placed = true;
  }
  if (!placed) return 0;

  const kept = after.filter((row) => !row.every(Boolean));
  const lines = after.length - kept.length;
  after = [...Array.from({ length: lines }, emptyRow), ...kept];

  const allClear = !after.some((row) => row.some(Boolean));
  if (allClear) pts += 500000;
  const heightAfter = highest(after);
  const danger = heightAfter <= 12;
  const careful = !danger && depth === 0;

  pts += careful ? y * 10 : y * 20;

  if (lines === 1 && careful && heightAfter >= 16 && holeBefore < 3 && !tspin) return 0;
  if (lines >= 1) pts += (careful ? [10, 50, 100, 100000] : [5000, 10000, 30000, 100000])[Math.min(lines, 4) - 1];

  if (lines < 4 && !allClear) {
    const holeAfter = holes(after);
    const lidAfter = lids(after);
    const valleyAfter = valleys(after);

    if (holeAfter > holeBefore) {
      pts -= (holeAfter - holeBefore) * 10;
      if (depth === 0) return 0;
    } else if (holeAfter < holeBefore) pts += (holeBefore - holeAfter) * (danger ? 10 : 5);

    if (lidAfter > lidBefore) pts -= (lidAfter - lidBefore) * (danger ? 20 : 10);
    else if (lidAfter < lidBefore) pts += (lidBefore - lidAfter) * (danger ? 20 : 10);

    if (tspin && lines >= 1) pts += 100000 * lines;

    if (valleyAfter > valleyBefore && valleyAfter >= 2) {
      pts -= (valleyAfter - valleyBefore) * 10;
      if (depth === 0) return 0;
    } else if (valleyAfter < valleyBefore) pts += (valleyBefore - valleyAfter) * (careful ? 10 : 20);

    if (heightBefore < heightAfter) pts += (heightAfter - heightBefore) * (careful ? 10 : 20);
    else if (heightBefore > heightAfter && (depth > 0 || danger)) pts -= (heightBefore - heightAfter) * 4;
  }
  return pts;
}

// thinkBestPosition() for one piece with no hold. grid: rows from the floor.
// can(candidate) says whether the game allows it: { x, y, rt } is where the
// piece is dropped, xSub and rtSub what it does there afterwards.
export function nullpominoThink(grid, id, can = () => true) {
  const field = Array.from({ length: HIDDEN + HEIGHT }, (_, i) => {
    const row = HEIGHT - 1 - (i - HIDDEN);
    return grid[row] ? grid[row].slice() : emptyRow();
  });
  let best = { x: 0, y: 0, rt: 0, xSub: 0, ySub: 0, rtSub: -1, pts: 0 };

  for (let depth = 0; depth < 2; ++depth) {
    for (let rt = 0; rt < 4; ++rt) {
      for (let x = -3; x < WIDTH; ++x) {
        if (DATA_X[id][rt].some((dx) => x + dx < 0 || x + dx >= WIDTH)) continue;
        let y = -4;
        while (!collides(field, id, x, y + 1, rt)) y++;
        if (collides(field, id, x, y, rt)) continue;
        const move = { x, y, rt, xSub: x, ySub: y, rtSub: -1 };
        if (!can(move)) continue;

        let pts = thinkMain(field, id, x, y, rt, -1, depth);
        if (pts >= best.pts) best = { ...move, pts };

        if (depth > 0 || best.pts <= 10 || id === PIECE_T) {
          // Slide under something, left then right.
          for (const side of [-1, 1]) {
            if (collides(field, id, x + side, y, rt) || !collides(field, id, x + side, y - 1, rt)) continue;
            const slide = { ...move, xSub: x + side };
            if (!can(slide)) continue;
            pts = thinkMain(field, id, x + side, y, rt, -1, depth);
            if (pts > best.pts) best = { ...slide, pts };
          }
          // Turn where it lies; this game turns one way, NullpoMino's "left".
          const rot = (rt + 3) % 4;
          const turn = { ...move, rtSub: rot };
          if (!collides(field, id, x, y, rot) && can(turn)) {
            pts = thinkMain(field, id, x, y, rot, rt, depth);
            if (pts > best.pts) best = { ...turn, pts };
          }
        }
      }
    }
    if (best.pts > 0) break;
  }
  return best;
}

const cellsKey = (cells) => cells.map(([r, c]) => r * WIDTH + c).sort((a, b) => a - b).join();

// The move for the game: only what the game can do. Netris turns a piece about
// another point, so a turn after the drop counts only if it ends where
// NullpoMino says it would.
export function chooseNullpominoMove({ moves, grid }, game) {
  const byCells = new Map(moves.map((move) => [cellsKey(move.cells), move]));
  const id = nullpominoId(game.curShape);
  const drop = ({ x, y, rt }) => byCells.get(cellsKey(nullpominoCells(id, x, y, rt)));
  const taken = (cells) => cells.some(([r, c]) => c < 0 || c >= WIDTH || r < 0 || grid[r]?.[c]);

  const afterTurn = (move) => {
    // Which of the game's shapes and origins the drop ended with.
    const rows = drop(move).cells.map((c) => c[0]);
    const cols = drop(move).cells.map((c) => c[1]);
    let shape = game.curShape;
    for (const command of drop(move).commands) if (command === "Rotate") shape = shape.rotateTo;
    const local = shapeCells(shape, 0, 0);
    const y = Math.min(...rows) - Math.min(...local.map((c) => c[0]));
    const x = Math.min(...cols) - Math.min(...local.map((c) => c[1]));
    return shapeCells(shape.rotateTo, y, x);
  };

  const can = (move) => {
    const dropped = drop(move);
    if (!dropped) return false;
    if (move.rtSub >= 0) {
      const turned = afterTurn(move);
      return !taken(turned) && cellsKey(turned) === cellsKey(nullpominoCells(id, move.x, move.y, move.rtSub));
    }
    return move.xSub === move.x || !taken(nullpominoCells(id, move.xSub, move.y, move.rt));
  };

  const best = nullpominoThink(grid, id, can);
  // When nothing rates above zero the original heads for column 0.
  const dropped = drop(best) ??
    moves.reduce((a, b) => (Math.min(...a.cells.map((c) => c[1])) <= Math.min(...b.cells.map((c) => c[1])) ? a : b), moves[0]);
  if (!dropped) return null;
  const after = best.rtSub >= 0 && drop(best) ? ["Rotate"]
    : best.xSub < best.x ? ["Left"] : best.xSub > best.x ? ["Right"] : [];
  return { ...dropped, commands: [...dropped.commands, ...after], value: best.pts };
}
