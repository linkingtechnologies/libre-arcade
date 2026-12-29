// SPDX-FileCopyrightText: 1994 William Shubert
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
//
// JavaScript port of board.c, play.c and wmslib's rnd.c from Pente 2.2.5
// (GPL-2.0-or-later). See specs/port-map.md.

export const WIDTH = 22;
export const LOC_MIN = WIDTH * 3 + 3;
export const LOC_MAX = LOC_MIN + 18 * WIDTH + 19;
export const GRIDSIZE = LOC_MAX + WIDTH * 3 + 3;

export const EMPTYA = 0; // empty, candidate for the computer
export const EMPTYB = 1; // empty
export const EDGE = 3;
export const PLAYER = (n) => 4 + n;
export const OPP = (n) => 5 - n;
export const WINNER = (n) => 6 + n;
export const isEmpty = (v) => v <= 1;
export const isStone = (v) => v >= 4;

export const DVEC = [-WIDTH - 1, -WIDTH, -WIDTH + 1, -1, WIDTH + 1, WIDTH, WIDTH - 1, 1];

export const xyLoc = (x, y) => x + y * WIDTH + LOC_MIN;
export const locX = (loc) => (loc - LOC_MIN) % WIDTH;
export const locY = (loc) => Math.floor((loc - LOC_MIN) / WIDTH);

const COLUMNS = "abcdefghjklmnopqrst";

export const locName = (loc) => COLUMNS[locX(loc)] + (locY(loc) + 1);

export function parseLoc(name) {
  const x = COLUMNS.indexOf(name[0]);
  const y = Number(name.slice(1)) - 1;
  if (x < 0 || !Number.isInteger(y) || y < 0 || y > 18) throw new Error(`Bad location: ${name}`);
  return xyLoc(x, y);
}

/** wmslib's additive lagged generator. int32() matches rnd_int32(). */
export function createRnd(seed) {
  const data = new Uint32Array(31);
  let indent = 0;
  let value = seed >>> 0;
  for (let i = 0; i < data.length; i++) {
    data[i] = value;
    value = (Math.imul(value, 13) + 3) >>> 0;
  }
  const int32 = () => {
    let dest = indent + 3;
    if (dest >= data.length) dest -= data.length;
    data[dest] += data[indent];
    if (++indent >= data.length) indent = 0;
    return data[dest] >>> 1;
  };
  for (let i = 0; i < 100; i++) int32();
  return { int32 };
}

export class Game {
  constructor(moves = []) {
    this.reset();
    for (const loc of moves) this.move(loc);
  }

  reset() {
    this.grid = new Uint8Array(GRIDSIZE).fill(EDGE);
    for (let x = 0; x < 19; x++) {
      for (let y = 0; y < 19; y++) this.grid[xyLoc(x, y)] = EMPTYB;
    }
    this.captures = [0, 0];
    this.moves = [];
    this.winner = null;
  }

  /** Player (0 or 1) to move. */
  get player() {
    return this.moves.length & 1;
  }

  get turn() {
    return this.moves.length >> 1;
  }

  /** The original has no draw handling; a full board ends the game here. */
  get isDraw() {
    if (this.winner !== null) return false;
    for (let y = 0; y < 19; y++) {
      for (let x = 0; x < 19; x++) if (isEmpty(this.grid[xyLoc(x, y)])) return false;
    }
    return true;
  }

  isLegal(loc) {
    if (this.winner !== null) return false;
    const { turn, player } = this;
    if (turn === 0 && player === 0) return loc === xyLoc(9, 9);
    if (!isEmpty(this.grid[loc])) return false;
    if (turn === 1 && player === 0) {
      const x = locX(loc);
      const y = locY(loc);
      if (x >= 7 && x <= 11 && y >= 7 && y <= 11) return false;
    }
    return true;
  }

  /** Plays a move without checking it (as pl_move). Returns the captured locations. */
  move(loc) {
    const { grid, player } = this;
    const own = PLAYER(player);
    const captured = [];
    let captures = this.captures[player];
    this.moves.push(loc);
    grid[loc] = own;
    for (let dir = 0; dir < 8; dir++) {
      const d = DVEC[dir];
      if (isStone(grid[loc + d]) && grid[loc + d] !== own &&
          grid[loc + d] === grid[loc + 2 * d] && grid[loc + 3 * d] === own) {
        captures++;
        grid[loc + d] = EMPTYA;
        grid[loc + 2 * d] = EMPTYA;
        captured.push(loc + d, loc + 2 * d);
      }
    }
    this.captures[player] = captures;
    let win = captures >= 5;
    for (let dir = 0; dir < 4; dir++) {
      const d = DVEC[dir];
      let run = 1;
      let cur = loc + d;
      while (grid[cur] === own) {
        cur += d;
        run++;
      }
      cur = loc - d;
      while (grid[cur] === own) {
        cur -= d;
        run++;
      }
      if (run >= 5) {
        win = true;
        grid[loc] = WINNER(player);
        for (cur = loc + d; grid[cur] === own; cur += d) grid[cur] = WINNER(player);
        for (cur = loc - d; grid[cur] === own; cur -= d) grid[cur] = WINNER(player);
      }
    }
    if (win) this.winner = player;
    return captured;
  }

  undo() {
    const moves = this.moves.slice(0, -1);
    this.reset();
    for (const loc of moves) this.move(loc);
  }
}
