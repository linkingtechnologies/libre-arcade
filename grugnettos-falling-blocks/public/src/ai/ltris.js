// SPDX-License-Identifier: GPL-3.0-or-later
//
// Port of the computer opponent of LTris 2.0.4, libgame/cpu.c, in
// reference/ltris/.
//
//   Copyright (C) 2001 by Michael Speck <kulkanie@gmx.net>
//
// LTris is free software under the GNU General Public License, version 2 or any
// later version. This port uses the "or later" permission.
//
// cpu_analyze_bowl() as it runs with LTris's default settings (normal style):
// the scores of bowl_compute_cpu_dest(), without the hold piece, which Netris
// does not have. The "clear" score belongs to the aggressive style only.

import { bestMove, drawn, shapeKey } from "./common.js";

export const LTRIS_SCORES = Object.freeze({ lines: 13, holes: -28, slope: -2, abyss: -7, block: -4 });

// bowl_init_block_masks(): four rotations of each piece in a 4x4 box, top row
// first.
const MASKS = [
  ["..../..#./.###/....", "..../..#./..##/..#.", "..../..../.###/..#.", "..../..#./.##./..#."],
  ["..../..#./..#./.##.", "..../.#../.###/....", "..../..##/..#./..#.", "..../..../.###/...#"],
  ["..../..../.##./..##", "..../...#/..##/..#.", "..../..../.##./..##", "..../...#/..##/..#."],
  ["..../..../.##./.##.", "..../..../.##./.##.", "..../..../.##./.##.", "..../..../.##./.##."],
  ["..../..../..##/.##.", "..../..#./..##/...#", "..../..../..##/.##.", "..../..#./..##/...#"],
  ["..../..#./..#./..##", "..../..../.###/.#..", "..../.##./..#./..#.", "..../...#/.###/...."],
  ["..#./..#./..#./..#.", "..../..../####/....", "..#./..#./..#./..#.", "..../..../####/...."],
];

// Every (x, rotation) of the box that gives a figure, with the box's offsets.
const BOXES = new Map();
for (const masks of MASKS) {
  masks.forEach((mask, rot) => {
    const rows = mask.split("/");
    const key = shapeKey(drawn(rows));
    const left = Math.min(...rows.map((row) => (row + "#").indexOf("#")));
    const top = rows.findIndex((row) => row.includes("#"));
    if (!BOXES.has(key)) BOXES.set(key, []);
    BOXES.get(key).push({ rot, left, top });
  });
}

// The names LTris gives a resting place: cells are [row from the floor, column].
export function ltrisPlacements(cells) {
  const column = Math.min(...cells.map((c) => c[1]));
  const highest = Math.max(...cells.map((c) => c[0]));
  return BOXES.get(shapeKey(cells)).map(({ rot, left, top }) =>
    ({ x: column - left, rot, y: 19 - highest - top }));
}

// cpu_analyze_bowl() for the piece put at cells of a 20-row board (rows from the
// floor). null if it sticks out of the top, where cpu.c writes outside its bowl.
export function ltrisScore(grid, cells, scores = LTRIS_SCORES) {
  if (cells.some(([row]) => row >= 20)) return null;
  const w = 10;
  const h = 20;
  // bowl[column][row from the top]: 0 empty, 1 old tile, 2 new, 3 completed.
  const bowl = Array.from({ length: w }, (_, i) => Array.from({ length: h }, (__, j) => grid[h - 1 - j][i]));
  for (const [row, col] of cells) bowl[col][h - 1 - row] = 2;

  const startY = (col) => {
    const j = bowl[col].findIndex((tile) => tile !== 0);
    return j < 0 ? h : j;
  };
  const columnHeight = (col) => (col === -1 || col === w ? h : h - startY(col));
  let bheight = 0;
  for (let i = 0; i < w; ++i) bheight = Math.max(bheight, columnHeight(i));

  // Completed rows are marked, then removed from the top one down.
  const complete = [];
  for (let j = 0; j < h; ++j) if (bowl.every((column) => column[j])) complete.push(j);
  for (const j of complete) {
    for (const column of bowl) {
      column.splice(j, 1);
      column.unshift(0);
    }
  }
  const lineCount = complete.length;

  const set = { lines: 0, holes: 0, slope: 0, abyss: 0, block: 0 };
  const lineScore = scores.lines + Math.trunc((scores.lines * bheight) / h);
  if (lineCount === 1) {
    if (bheight <= 5) set.lines = -lineScore;
    else if (bheight <= 12) set.lines = -Math.trunc(lineScore / 2);
  } else set.lines = lineScore * ((lineCount * (lineCount + 1)) / 2);

  for (let i = 0; i < w; ++i) {
    for (let j = startY(i); j < h; ++j) if (!bowl[i][j]) set.holes += scores.holes;
  }

  for (let i = 1; i < w - 1; ++i) {
    set.slope += scores.slope * Math.abs(columnHeight(i + 1) - columnHeight(i));
    set.slope += scores.slope * Math.abs(columnHeight(i - 1) - columnHeight(i));
  }

  for (let i = 0; i < w; ++i) {
    // The last column may stay deep while the bowl is low.
    if (i === w - 1 && bheight < Math.trunc(h / 3)) continue;
    const depth = Math.min(columnHeight(i - 1), columnHeight(i + 1)) - columnHeight(i);
    if (depth >= 2) set.abyss += scores.abyss * depth;
  }

  if (bheight < h / 2) {
    for (let i = 0; i < w; ++i) {
      const top = startY(i);
      let gap = top;
      while (gap < h && bowl[i][gap] !== 0) gap++;
      if (gap === h) continue;
      let j = top;
      let fresh = 0;
      for (; j < h && bowl[i][j] === 2; ++j) fresh++;
      if (fresh && gap - j <= 1) set.block += fresh * scores.block;
    }
  } else {
    // What is left of the new piece.
    for (const column of bowl) for (const tile of column) if (tile === 2) set.block += scores.block;
  }

  return set.holes + set.lines + set.abyss + set.slope + set.block;
}

export function chooseLtrisMove({ moves, grid }) {
  return bestMove(
    moves,
    (move) => ltrisScore(grid, move.cells),
    // cpu_analyze_data() tries rotations, then columns, and among equal scores
    // takes one only if it lands lower.
    (move) => {
      const places = ltrisPlacements(move.cells).sort((a, b) => b.y - a.y || a.rot - b.rot || a.x - b.x);
      return [-places[0].y, places[0].rot, places[0].x];
    },
  );
}
