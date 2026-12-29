// SPDX-License-Identifier: GPL-2.0-or-later
// The states in fixtures/oracle.json were produced by the original C++ (tools/oracle).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { trace, digest } from '../tools/trace.mjs';

const games = JSON.parse(readFileSync(new URL('./fixtures/oracle.json', import.meta.url)));

test(`the port replays ${games.length} games of the original state by state`, () => {
  assert.ok(games.length >= 100);
  for (const { sha256, states, ...game } of games) {
    const lines = trace(game);
    assert.equal(lines.length, states, `seed ${game.seed}`);
    assert.equal(digest(lines), sha256, `seed ${game.seed}`);
  }
});
