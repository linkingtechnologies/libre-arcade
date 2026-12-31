// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Games recorded after tools/engine-compare.mjs found the original C code and the port in agreement.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runCommand } from '../tools/commands.mjs';
import { createRandom } from '../public/src/random.js';
import { initAwele, play, str2awele, PLAYER1, PLAYER2 } from '../public/src/engine.js';

const games = JSON.parse(readFileSync(new URL('fixtures/engine.json', import.meta.url), 'utf8'));

test('recorded games of the original are reproduced, command by command', () => {
  let commands = 0;
  for (const [seed, ...log] of games) {
    const random = createRandom(Number(seed.split(' ')[1]));
    for (let i = 0; i < log.length; i += 2, commands++) assert.equal(runCommand(log[i], random), log[i + 1], log[i]);
  }
  assert.ok(commands > 500);
});

test('lrand48 after srand48(1) gives the values of the C library', () => {
  const random = createRandom(1);
  assert.deepEqual([random.lrand48(), random.lrand48(), random.lrand48()], [89400484, 976015093, 1792756325]);
});

test('a move that leaves the other side empty hands the remaining seeds to the other player', () => {
  const a = initAwele();
  a.board.set([0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0]);
  // the player's only seed goes across and makes 2: both are taken, the computer has nothing left
  assert.equal(play(5, a, PLAYER1), false);
  assert.equal(a.p1, 2);
  assert.equal(a.p2, 0);

  const b = initAwele();
  b.board.set([0, 0, 0, 4, 4, 4, 0, 0, 0, 0, 0, 1]);
  assert.equal(play(11, b, PLAYER2), true);
});

test('the string shared with the script round-trips', () => {
  const { a, cp, lev } = str2awele('03060512040404040404040404040404');
  assert.deepEqual([cp, lev, a.p1, a.p2, a.board.length], [3, 6, 5, 12, 12]);
});
