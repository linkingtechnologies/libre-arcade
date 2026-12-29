// SPDX-License-Identifier: GPL-2.0-or-later
// The rules worth naming, on boards laid out by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Session, LAND, WATER, BOMB, ORANGE, BLUE, BONUS2, EASY, NORMAL, HARD } from '../public/src/rules.js';

function scene({ player = { x: 5, y: 10 }, enemies = [], bonuses = [] } = {}) {
  const s = new Session({ seed: 3 });
  s.board.forEach((row) => row.fill(LAND));
  s.player = { ...player };
  s.penguin = { x: 10, y: 0 };
  s.target = { ...player, visible: false };
  s.enemies = enemies.map((e) => ({ ...e }));
  s.bonuses = bonuses.map((b) => ({ ...b }));
  return s;
}

test('enemy and bonus counts per difficulty and level', () => {
  const count = (difficulty, level) => {
    const s = new Session({ seed: 9, difficulty, level });
    return [s.enemies.length, s.bonuses.length];
  };
  assert.deepEqual(count(EASY, 1), [6, 5]);
  assert.deepEqual(count(NORMAL, 1), [11, 3]);
  assert.deepEqual(count(HARD, 1), [16, 2]);
  assert.deepEqual(count(EASY, 7), [12, 2]);
});

test('water blocks the player, a mine kills', () => {
  const s = scene();
  s.board[9][5] = WATER;
  assert.equal(s.press('8').moved, false);
  s.board[10][6] = BOMB;
  assert.equal(s.press('6').outcome, 'over');
  assert.equal(s.level, 1);
});

test('actions cost no turn and need an empty square', () => {
  const s = scene({ enemies: [{ type: ORANGE, x: 15, y: 5 }] });
  s.press('target');
  assert.equal(s.press('do').changed, false, 'the player stands there');
  s.press('8');
  assert.equal(s.press('do').changed, true);
  assert.equal(s.board[9][5], WATER);
  assert.equal(s.stock[0], 2);
  assert.deepEqual(s.enemies[0], { type: ORANGE, x: 15, y: 5 });
});

test('an adjacent enemy jumps onto the player across water', () => {
  const s = scene({ player: { x: 4, y: 9 }, enemies: [{ type: ORANGE, x: 6, y: 8 }] });
  // Water on both sides of the diagonal between the enemy and where the player steps.
  s.board[8][5] = WATER;
  s.board[9][6] = WATER;
  assert.equal(s.press('6').outcome, 'over');
});

test('when an enemy dies on a mine, the next one misses its turn', () => {
  const s = scene({ enemies: [{ type: ORANGE, x: 15, y: 15 }, { type: ORANGE, x: 2, y: 2 }] });
  // Every neighbour of the first enemy is water except a mine, so it has one move.
  for (let x = 14; x <= 16; x++) for (let y = 14; y <= 16; y++) s.board[y][x] = WATER;
  s.board[14][14] = BOMB;
  s.press('8');
  assert.equal(s.enemies.length, 1);
  assert.deepEqual(s.enemies[0], { type: ORANGE, x: 2, y: 2 });
  assert.equal(s.board[14][14], WATER);
});

test('walled in: water all around and no land left', () => {
  const s = scene({ player: { x: 0, y: 10 } });
  for (const [x, y] of [[0, 9], [1, 9], [1, 10], [1, 11], [0, 11]]) s.board[y][x] = WATER;
  assert.equal(s.isStuck(), false, 'land is left');
  s.stock[1] = 0;
  assert.equal(s.isStuck(), true);
  for (const key of '123456789') assert.equal(s.press(key).moved, false, key);
  s.board[9][1] = BOMB;
  assert.equal(s.isStuck(), false, 'stepping on a mine is still a move');
});

test('a diagonal into the edge slides along it', () => {
  const s = scene({ player: { x: 0, y: 10 } });
  s.press('7');
  assert.deepEqual(s.player, { x: 0, y: 9 });
});

test('a bonus gives points and stock, and the penguin carries them on', () => {
  const s = scene({ bonuses: [{ type: BONUS2, x: 5, y: 9 }], enemies: [{ type: BLUE, x: 19, y: 19 }] });
  s.press('8');
  assert.equal(s.score, 200);
  assert.deepEqual(s.stock, [6, 6, 2]);
  s.penguin = { x: 5, y: 8 };
  const result = s.press('8');
  assert.equal(result.outcome, 'won');
  assert.equal(s.level, 2);
  assert.equal(s.score, 200);
  assert.deepEqual(s.stock, [9, 9, 3]);
});
