// SPDX-License-Identifier: GPL-3.0-or-later

import assert from "node:assert/strict";
import { test } from "node:test";
import { duel, Seat, staysWithin, survive } from "../scripts/tournament.mjs";

test("two seats with the same seed are dealt the same pieces", () => {
  const seats = ["bcts", "dellacherie"].map((name) => new Seat(name, { seed: 3, rows: 20 }));
  for (let piece = 0; piece < 200; ++piece) {
    // Rotations of a piece are the same colour.
    assert.equal(seats[0].game.curShape.type, seats[1].game.curShape.type, `piece ${piece}`);
    for (const seat of seats) seat.place();
  }
});

test("a move stays within the board if, once full rows are gone, nothing is above it", () => {
  const empty = () => Array.from({ length: 6 }, () => new Array(4).fill(0));
  const grid = empty();
  grid[0] = [1, 1, 1, 0];
  assert.equal(staysWithin(grid, [[0, 3], [1, 3], [2, 3]], 2), true); // the floor row goes
  assert.equal(staysWithin(grid, [[1, 0], [2, 0], [3, 0]], 2), false);
});

test("junk goes to the opponent and a player against itself draws", () => {
  const same = duel(["ltris", "ltris"], { seed: 2, cap: 500 });
  assert.equal(same.winner, null);
  assert.equal(same.sent[0], same.sent[1]);
  assert.ok(same.sent[0] > 0);
});

test("a duel does not depend on which side a player sits", () => {
  const one = duel(["eltetris", "xtbot"], { seed: 5, cap: 400 });
  const other = duel(["xtbot", "eltetris"], { seed: 5, cap: 400 });
  assert.equal(one.rounds, other.rounds);
  assert.deepEqual(one.sent, [...other.sent].reverse());
  assert.equal(one.winner, other.winner === null ? null : 1 - other.winner);
});

test("the players that rate moves have every command accepted; sr and xlockmore play too", () => {
  for (const name of ["xtbot", "ksirtet", "ltris", "dellacherie", "bcts", "nullpomino", "eltetris", "tetrisai", "custom"]) {
    const seat = new Seat(name, { seed: 1 });
    while (!seat.lost && seat.pieces < 60) seat.place();
    assert.equal(seat.refused, 0, name);
  }
  // With seed 3 sr asks for a drop again once its piece is down: the piece has
  // to go on falling.
  for (const name of ["sr", "xlock"]) {
    for (const seed of [1, 3]) assert.ok(survive(name, { seed, cap: 60 }).pieces > 1, name);
  }
});
