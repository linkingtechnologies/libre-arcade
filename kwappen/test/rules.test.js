// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame, NEXT, PLACE, RIGHT, SELECT } from '../public/src/engine.js';
import { insert, parse, place, PLACES } from '../public/src/highscore.js';
import { ctime, seedFromText } from '../public/src/seed.js';

/* a game whose columns are written by hand, rows from the bottom */
function board(columns, { stone = 1, column = 3, ...options } = {}) {
  let n = 0;
  const game = createGame({ rand: () => n++ * 7, autoShrinkDelay: false, ...options });
  game.paint();
  game.cells.fill(0);
  columns.forEach((stones, c) => stones.forEach((v, r) => { game.cells[r * 4 + c] = v; }));
  game.state.stein1 = stone;
  game.state.spalte1 = column;
  game.state.status = SELECT;
  return game;
}
const read = (game, c) => Array.from({ length: game.height(c) }, (_, r) => game.turm(r, c));
/** Moves the top of column `from` to column `to`. */
function move(game, from, to) {
  game.click(from, game.height(from) - 1);
  assert.equal(game.state.status, PLACE);
  game.click(to, 0);
}

test('a new game: four columns of six, no equal neighbours, no row of one suit', () => {
  let seed = 1;
  const game = createGame({ rand: () => (seed = (seed * 48271) % 2147483647) });
  for (let n = 0; n < 200; n++) {
    game.newGame();
    game.paint();
    for (let c = 0; c < 4; c++) {
      const column = read(game, c);
      assert.equal(column.length, 6);
      for (let r = 1; r < 6; r++) assert.notEqual(column[r], column[r - 1]);
    }
    for (let r = 0; r < 6; r++) assert.notEqual(new Set([0, 1, 2, 3].map((c) => game.turm(r, c) % 4)).size, 1);
  }
});

test('equal stones upon each other go, and what then meets goes too', () => {
  const game = board([[5, 9], [2, 9], [3, 7, 7, 3], [4]], { stone: 6 });
  move(game, 0, 1); // 9 on 9
  assert.deepEqual(read(game, 1), [2]);
  assert.deepEqual(read(game, 2), []);
});

test('four of one suit in a row go; three are marked', () => {
  const game = board([[1, 2], [5], [9], [3, 13]], { stone: 6, column: 0 });
  assert.equal(game.threeLight(0), true);
  move(game, 3, 3); // the same column: a turn with no move
  assert.deepEqual(read(game, 3), [3, 13]);
  const four = board([[1, 2], [5], [9], [13, 3]], { stone: 6, column: 0 });
  assert.equal(four.threeLight(0), false);
  assert.deepEqual([0, 1, 2, 3].map((c) => read(four, c).length), [2, 1, 1, 2]);
  move(four, 0, 0);
  assert.deepEqual([0, 1, 2, 3].map((c) => read(four, c)), [[2, 6], [], [], [3]]);
});

test('a column can be reversed', () => {
  const game = board([[1, 2, 3], [4], [5], [6]], { stone: 7 });
  game.rotate(0);
  assert.deepEqual(read(game, 0), [3, 2, 1]);
  assert.deepEqual(read(game, 3), [6, 7]);
  assert.equal(game.state.status, SELECT);
});

test('the right button takes the choice back', () => {
  const game = board([[1, 2], [4], [5], [6]]);
  game.click(0, 1);
  game.click(2, 0, RIGHT);
  assert.equal(game.state.status, SELECT);
  assert.deepEqual(read(game, 0), [1, 2]);
});

test('the computer’s stone can be swapped once a turn', () => {
  const game = board([[1, 2], [4], [5], [6]], { stone: 3 });
  game.swapStone();
  const swapped = game.state.stein1;
  assert.notEqual(swapped, 3);
  game.swapStone();
  assert.equal(game.state.stein1, swapped);
  assert.equal(game.state.swapEnabled, false);
});

test('ten stones in a column after the shrink lose the game', () => {
  const events = [];
  const game = board([[1, 2, 1, 2, 1, 2, 1, 2, 1], [3, 4], [5], [6]], { stone: 9, column: 0, onEvent: (e) => events.push(e.type) });
  move(game, 1, 1);
  assert.equal(game.state.status, 10);
  game.tick();
  assert.deepEqual(events, ['lost']);
});

test('at most one stone in every column wins', () => {
  const events = [];
  const game = board([[1, 7], [7], [], []], { stone: 9, column: 2, onEvent: (e) => events.push(e) });
  move(game, 0, 1);
  assert.equal(game.state.status, 11);
  game.tick();
  assert.equal(events[0].type, 'won');
});

test('quirk: a very tall column leaves a stone behind above the gap', () => {
  // 9 stones, two equal on top after the move and the computer's: 11 high
  const game = board([[1, 2, 3, 4, 5, 6, 7, 8, 9], [9, 10], [], [1, 2]], { stone: 10, column: 0 });
  move(game, 1, 0);
  assert.equal(game.height(0), 9);
  assert.equal(game.turm(9, 0), 0);
  assert.equal(game.turm(10, 0), 10);
});

test('quirk: another background takes the turn back, and can undo a lost game', () => {
  const events = [];
  const game = board([[1, 2, 1, 2, 1, 2, 1, 2, 1], [3, 4], [5], [6]], { stone: 9, column: 0, onEvent: (e) => events.push(e.type) });
  move(game, 1, 1);
  game.setBackground(2);
  game.tick();
  assert.equal(game.state.background, 2);
  assert.equal(game.state.status, SELECT);
  assert.deepEqual(events, []);
  assert.notEqual(game.state.status, NEXT);
});

test('where the original would loop for ever, the port goes on', () => {
  const tall = [1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 3, 3];
  const game = board([tall, [5], [6], [7, 8]], { stone: 9, column: 1 });
  move(game, 3, 3);
  assert.equal(game.state.stuck, true);
  assert.equal(game.state.status, 10);
});

test('50 places, lower times first, equal times after the older one', () => {
  let table = [];
  for (let i = 0; i < 60; i++) table = insert(table, 100 - i, `p${i}`);
  assert.equal(table.length, PLACES);
  assert.equal(table[0].seconds, 41);
  assert.equal(place(table, 41), 1);
  assert.equal(place(table, 1000), -1);
  assert.deepEqual(parse('not json'), []);
  assert.deepEqual(parse(JSON.stringify(table)), table);
});

test('the seed is made from the text of ctime()', () => {
  assert.equal(ctime(new Date(2004, 5, 3, 9, 5, 7)), 'Thu Jun  3 09:05:07 2004\n');
  assert.equal(seedFromText('ab'), 98);
});
