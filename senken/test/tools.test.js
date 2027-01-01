// SPDX-License-Identifier: GPL-2.0-only
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { play, SCENES } from '../tools/actions.mjs';
import { fingerprint } from '../tools/views.mjs';

const recorded = JSON.parse(readFileSync(new URL('./fixtures/tools.json', import.meta.url), 'utf8'));
const seen = new Set();

// The fingerprints are of what the original client did with the same button
// presses: its pictures, the orders it sent, the money and the map. Compared and
// recorded by tools/actions.mjs.
for (const game of SCENES) {
  test(`uses the tools on ${game} as the original does`, async () => {
    for (const [name, mine] of (await play(game)).outputs) {
      seen.add(name);
      assert.equal(fingerprint(mine), recorded[name], name);
    }
  });
}

test('every recorded result is still compared', () => {
  assert.deepEqual(Object.keys(recorded).filter((name) => !seen.has(name)), []);
});

test('the font of the prices is the original file', () => {
  const mine = readFileSync(new URL('../public/data/img/f_small_green.bmp', import.meta.url));
  const theirs = readFileSync(new URL('../reference/senken-0.3.0/img/f_small_green.bmp', import.meta.url));
  assert.ok(mine.equals(theirs));
});
