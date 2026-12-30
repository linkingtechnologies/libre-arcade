// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Replays what tools/original/oracle.mjs observed in the running original: the
// same clicks, at the same pixels, must leave the model with the same board.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { LEVELS } from '../public/src/levels.js';
import { Round } from '../public/src/rules.js';

const observed = JSON.parse(await readFile(new URL('fixtures/original.json', import.meta.url), 'utf8'));
const up = { x: 0, y: 0, down: false };

test('the fixture covers levels of 2, 3 and 4 colours', () => {
  assert.deepEqual([...new Set(observed.map((o) => LEVELS[o.level - 1].colours))].sort(), [2, 3, 4]);
});

for (const [i, { level, clicks, board, moves }] of observed.entries()) {
  test(`observation ${i + 1}: level ${level} after ${clicks.length} clicks`, () => {
    const round = new Round(LEVELS[level - 1]);
    const wait = (n) => {
      for (let f = 0; f < n; f++) round.frame(up);
    };
    wait(4);
    for (const [x, y] of clicks) {
      round.frame({ x, y, down: true });
      wait(20);
    }
    const seen = Array.from({ length: round.level.rows }, (_, y) =>
      Array.from({ length: round.level.cols }, (_, x) => round.cell(x + 1, y + 1)).join(''));
    assert.deepEqual(seen, board);
    assert.equal(round.moves, moves);
  });
}
