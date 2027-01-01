// SPDX-License-Identifier: GPL-3.0-or-later
//
// Port of the piece chooser of Bastet 0.43.2 ("bastard Tetris"), in
// reference/bastet/: it does not play, it picks for the player the piece that
// can do least. This is its mode without a preview (NoPreviewBlockChooser),
// Netris showing none.
//
//     Bastet - tetris clone with embedded bastard block chooser
//     (c) 2005-2009 Federico Poloni <f.polonithirtyseven@sns.it> minus 37
//
// GNU General Public License, version 3 or (at your option) any later version.

import { shapeCells, STANDARD_PIECES } from "../engine.js";
import { shapeKey } from "./common.js";

const WIDTH = 10;
const HEIGHT = 20;
const HIDDEN = 2; // rows above the visible well
const START = { x: 3, y: -2, o: 0 }; // BlockPosition()
const GAME_OVER = -1000;

// Block.cpp, in BlockType's order O I Z T J S L: the four orientations of each
// piece, [x, y] with y growing downwards. Bastet's own rotations, not Netris's.
export const BASTET_BLOCKS = [
  ["11 21 10 20", "11 21 10 20", "11 21 10 20", "11 21 10 20"],
  ["01 11 21 31", "23 21 22 20", "02 12 22 32", "13 11 12 10"],
  ["11 21 00 10", "12 11 21 20", "12 22 01 11", "02 01 11 10"],
  ["01 11 21 10", "12 11 21 10", "12 01 11 21", "12 01 11 10"],
  ["01 11 21 00", "12 11 10 20", "22 01 11 21", "02 12 11 10"],
  ["01 11 10 20", "22 11 21 10", "02 12 11 21", "12 01 11 00"],
  ["01 11 21 20", "12 22 11 10", "02 01 11 21", "12 11 00 10"],
].map((block) => block.map((cells) => cells.split(" ").map((cell) => [Number(cell[0]), Number(cell[1])])));

const BLOCK_OF = new Map(BASTET_BLOCKS.flatMap((block, type) =>
  block.map((cells) => [shapeKey(cells.map(([x, y]) => [-y, x])), type])));

export const bastetType = (shape) => BLOCK_OF.get(shapeKey(shapeCells(shape, 0, 0)));

// The game's shape for one of Bastet's types, turned as Netris brings it in.
export const netrisShape = (type) => STANDARD_PIECES.find((shape) => bastetType(shape) === type);

// The well is an array of 22 rows of ten bits, the two hidden ones first.
const FULL = (1 << WIDTH) - 1;

export function bastetWell(grid) {
  return Array.from({ length: HEIGHT + HIDDEN }, (_, i) =>
    (grid[HEIGHT + HIDDEN - 1 - i] ?? []).reduce((bits, cell, x) => (cell ? bits | (1 << x) : bits), 0));
}

const accommodates = (well, cells, x, y) => cells.every(([dx, dy]) => {
  const cx = x + dx;
  const cy = y + dy;
  return cx >= 0 && cx < WIDTH && cy >= -HIDDEN && cy < HEIGHT && !(well[cy + HIDDEN] & (1 << cx));
});

// Searcher: every place the piece can reach from the start by turning, moving
// and falling, and visit() for those where it cannot fall further.
function search(well, type, visit) {
  const block = BASTET_BLOCKS[type];
  const seen = new Set();
  const stack = [START];
  while (stack.length) {
    const { x, y, o } = stack.pop();
    const id = ((x + 8) * 64 + (y + 8)) * 4 + o;
    if (seen.has(id)) continue;
    seen.add(id);
    // RotateCW, RotateCCW, Left, Right, Down.
    for (const next of [{ x, y, o: (o + 1) & 3 }, { x, y, o: (o + 3) & 3 },
      { x: x - 1, y, o }, { x: x + 1, y, o }]) {
      if (accommodates(well, block[next.o], next.x, next.y)) stack.push(next);
    }
    if (accommodates(well, block[o], x, y + 1)) stack.push({ x, y: y + 1, o });
    else visit(block[o], x, y);
  }
}

// Well::LockAndClearLines and Evaluate(). null: the piece stayed out of sight.
function evaluate(well, cells, x, y) {
  if (cells.every(([, dy]) => y + dy < 0)) return null;
  const rows = well.slice();
  for (const [dx, dy] of cells) rows[y + dy + HIDDEN] |= 1 << (x + dx);
  const complete = (i) => i >= HIDDEN + y && i < HIDDEN + y + 4 && rows[i] === FULL;
  const kept = rows.filter((_, i) => !complete(i));
  const lines = rows.length - kept.length;

  let empty = 0;
  while (empty < kept.length + lines && (empty < lines || !kept[empty - lines])) empty++;
  // The original meant to add up the holes-free cells under the skyline, but its
  // running "occupied" set stays empty: every row counts whole. Kept.
  return 100000000 * lines + 10000 * WIDTH * rows.length + 1000 * empty;
}

// For each type, the best that can be done with it.
export function bastetScores(well) {
  return BASTET_BLOCKS.map((_, type) => {
    let best = GAME_OVER;
    search(well, type, (cells, x, y) => {
      const score = evaluate(well, cells, x, y);
      if (score !== null && score > best) best = score;
    });
    return best;
  });
}

// random() % max, as the chooser uses it.
const below = (random, max) => Math.floor(random() * max);

// NoPreviewBlockChooser::GetNext(): the worst piece four times in five, at times
// the second or third worst.
export function bastetPick(scores, random = (max) => below(Math.random, max)) {
  const final = scores.map((score) => score + random(100));
  const sorted = final.slice().sort((a, b) => a - b);
  const draw = random(100);
  const position = [80, 92, 98, 100].findIndex((limit) => limit >= draw);
  return final.indexOf(sorted[position]);
}

// The chooser for NetrisGame: the first piece is I, J, L or T ("Bastet is a
// gentleman"), then the worst it can find.
export function bastetChooser(random = (max) => below(Math.random, max)) {
  return {
    first: () => netrisShape([1, 4, 6, 3][random(4)]),
    next: (game) => {
      const grid = Array.from({ length: HEIGHT + HIDDEN }, (_, r) =>
        Array.from({ length: WIDTH }, (__, x) => game.board.getRaw(r, x) > 0));
      return netrisShape(bastetPick(bastetScores(bastetWell(grid)), random));
    },
  };
}
