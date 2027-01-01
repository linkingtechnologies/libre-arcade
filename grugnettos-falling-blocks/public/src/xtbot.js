// SPDX-License-Identifier: GPL-3.0-or-later
//
// Port of decide.c, the decision module of xtbot, the automatic player of xtris.
//
//   Copyright (C) 1996 Roger Espel Llima <roger.espel.llima@pobox.com>
//
// xtris and xtbot are free software under the GNU General Public License,
// version 2 or any later version (stated in their README). This port uses the
// "or later" permission. The original files are in reference/xtbot/.
//
// eval() is transcribed, with its default (not OLD_ALGORITHM) code and the
// default coefficients, which its author obtained with a genetic algorithm.
// xtbot.c's protocol, its waits before dropping and decide()'s own search are
// not ported: the moves come from moves.js and are rated here.

// frontier, height, hole, drop, pit, ehole: coeff_f ... coeff_ehole of decide.c.
export const XTBOT_WEIGHTS = Object.freeze({
  frontier: 260, height: 110, hole: 450, drop: 290, pit: 190, ehole: 80,
});

// shape[7][4][8] of xtbot.c: four (x, y) pairs for each piece and rotation. A
// cell is at column x + dx and, counting rows from the top, at row y - dy.
export const XTBOT_SHAPES = [
  [[1, 3, 2, 3, 3, 3, 4, 3], [3, 1, 3, 2, 3, 3, 3, 4], [1, 3, 2, 3, 3, 3, 4, 3], [3, 1, 3, 2, 3, 3, 3, 4]], // I
  [[2, 3, 3, 3, 2, 2, 3, 2], [2, 3, 3, 3, 2, 2, 3, 2], [2, 3, 3, 3, 2, 2, 3, 2], [2, 3, 3, 3, 2, 2, 3, 2]], // O
  [[3, 2, 2, 3, 3, 3, 4, 3], [3, 2, 3, 3, 3, 4, 4, 3], [2, 2, 3, 2, 4, 2, 3, 3], [2, 3, 3, 2, 3, 3, 3, 4]], // T
  [[2, 2, 2, 3, 3, 3, 4, 3], [3, 2, 3, 3, 3, 4, 4, 2], [2, 2, 3, 2, 4, 2, 4, 3], [2, 4, 3, 2, 3, 3, 3, 4]], // L
  [[2, 3, 3, 3, 4, 2, 4, 3], [3, 2, 3, 3, 3, 4, 4, 4], [2, 2, 3, 2, 4, 2, 2, 3], [2, 2, 3, 2, 3, 3, 3, 4]], // J
  [[2, 2, 3, 2, 3, 3, 4, 3], [3, 3, 3, 4, 4, 2, 4, 3], [2, 2, 3, 2, 3, 3, 4, 3], [3, 3, 3, 4, 4, 2, 4, 3]], // S
  [[2, 3, 3, 2, 3, 3, 4, 2], [3, 2, 3, 3, 4, 3, 4, 4], [2, 3, 3, 2, 3, 3, 4, 2], [3, 2, 3, 3, 4, 3, 4, 4]], // Z
];
export const XTBOT_ROTATIONS = [2, 1, 4, 4, 4, 2, 2];

const signature = (cells) => {
  const row = Math.min(...cells.map((c) => c[0]));
  const col = Math.min(...cells.map((c) => c[1]));
  return cells.map(([r, c]) => (r - row) * 4 + (c - col)).sort((a, b) => a - b).join();
};

// Every distinct orientation, as xtbot numbers it.
const ORIENTATIONS = new Map();
XTBOT_ROTATIONS.forEach((count, piece) => {
  for (let rot = 0; rot < count; ++rot) {
    const shape = XTBOT_SHAPES[piece][rot];
    const cells = [0, 1, 2, 3].map((i) => [-shape[2 * i + 1], shape[2 * i]]);
    ORIENTATIONS.set(signature(cells), {
      piece, rot,
      left: Math.min(...cells.map((c) => c[1])),
      top: Math.max(...cells.map((c) => -c[0])),
    });
  }
});

// xtbot's name for a place in its pit: cells are [row from the top, column].
// null if a cell is above the pit (xtbot's sticksout).
export function xtbotPlacement(cells) {
  if (cells.some(([row]) => row < 0)) return null;
  const { piece, rot, left, top } = ORIENTATIONS.get(signature(cells));
  return {
    piece,
    rot,
    x: Math.min(...cells.map((c) => c[1])) - left,
    y: Math.min(...cells.map((c) => c[0])) + top,
  };
}

// eval() of decide.c. pit[row][column] is 1 where filled, row 0 at the top, the
// piece being rated included and completed rows not yet removed. yy is xtbot's
// row number of the piece.
export function xtbotEval(pit, yy, weights = XTBOT_WEIGHTS) {
  const lines = pit.map((row) => row.reduce((count, cell) => count + cell, 0));

  // "ehole": holes weighted by how much lies on top of them.
  const lin = new Array(20).fill(0);
  const hol = pit.map(() => new Array(10).fill(0));
  const blockeds = new Array(10).fill(-1);
  let eHoles = 0;
  for (let i = 0; i < 20; ++i) {
    for (let j = 0; j < 10; ++j) {
      if (pit[i][j]) {
        blockeds[j] = i;
        continue;
      }
      hol[i][j] = 1;
      if (blockeds[j] >= 0) {
        for (let ii = Math.max(blockeds[j], i - 2); ii < i; ++ii) if (pit[ii][j]) hol[i][j] += lin[ii];
      }
      lin[i] += hol[i][j];
      eHoles += hol[i][j];
    }
  }

  let v = 0;
  let holes = 0;
  let maxHeight = 20; // the row of the highest cell, counted from the top
  let frontier = 0;
  for (let j = 0; j < 10; ++j) {
    let blocked = false;
    for (let i = 0; i < 20; ++i) {
      if (lines[i] === 10) continue;
      if (pit[i][j] && i < maxHeight) maxHeight = i;
      if (pit[i][j]) blocked = true;
      else {
        if (blocked) holes++;
        if (i > 0 && pit[i - 1][j]) frontier++;
        if (i < 19 && pit[i + 1][j]) frontier++;
        if ((j > 0 && pit[i][j - 1]) || j === 0) frontier++;
        if ((j < 9 && pit[i][j + 1]) || j === 9) frontier++;
      }
    }

    // "pit": how deep the slots are that need an I piece. The original tests
    // j < 19 where it means j < 9, so right of the last column it reads the
    // first cell of the row below (C keeps the rows one after another). Kept.
    // Below the floor it reads past the array, which does not change the sum.
    const full = (i) => lines[i] === 10;
    const rightFilled = (i) => (j < 9 ? pit[i][j + 1] : i < 19 ? pit[i + 1][0] : 1);
    let i = 0;
    while (i < 20 && (!pit[i][j] || full(i)) &&
      ((j > 0 && (!pit[i][j - 1] || full(i))) || !rightFilled(i) || full(i))) i++;
    let p = 0;
    for (; i < 20 && !pit[i][j]; i++) p++;
    if (p >= 2) v -= weights.pit * (p - 1);
  }

  return v - weights.frontier * frontier - weights.height * maxHeight -
    weights.hole * holes + weights.drop * yy - weights.ehole * eHoles;
}

// Rates a resting place of the falling piece in this game: grid rows counted from
// the floor (rows above the 20th are not seen, as xtbot has a pit of 20), cells
// [row from the floor, column]. null if xtbot would not consider it.
export function xtbotRate(grid, cells) {
  const inPit = cells.map(([row, col]) => [19 - row, col]);
  const place = xtbotPlacement(inPit);
  if (!place) return null;
  const pit = Array.from({ length: 20 }, (_, i) => grid[19 - i]?.slice() ?? new Array(10).fill(0));
  for (const [row, col] of inPit) pit[row][col] = 1;
  return { ...place, value: xtbotEval(pit, place.y) };
}
