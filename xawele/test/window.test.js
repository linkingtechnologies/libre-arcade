// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Scripts recorded after tools/compare.mjs found every redraw of the original window and of the port equal.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { play } from '../tools/scenarios.mjs';
import { hashScreen } from '../tools/state.mjs';
import { createXawele, holeAt, UPDATE } from '../public/src/script.js';
import { createRandom } from '../public/src/random.js';

const recorded = JSON.parse(readFileSync(new URL('fixtures/window.json', import.meta.url), 'utf8'));

test('every redraw of the recorded scripts is the original\'s', () => {
  for (const [number, { script, screens, digest }] of recorded.entries()) {
    const { hashes } = play(script);
    assert.equal(hashes.length, screens, `script ${number}`);
    assert.equal(hashScreen(hashes.join()), digest, `script ${number}`);
  }
});

test('the start: twelve holes of four seeds and the greeting', () => {
  const { canvas, vars } = createXawele(createRandom(1));
  assert.equal(canvas.items.filter((i) => i.tags.includes('trou')).length, 12);
  assert.equal(canvas.items.filter((i) => i.tags.includes('feve')).length, 48);
  assert.equal(vars.status_str, 'Welcome to AWELE 1.0');
});

test('a move of the player is answered by the computer', () => {
  const game = createXawele(createRandom(1));
  const steps = [...game.button1(2)];
  assert.ok(steps.includes(UPDATE));
  assert.equal(game.vars.status_str, 'Your turn');
  assert.equal(game.vars.cursor, 'top_left_arrow');
  game.undo();
  assert.equal(game.vars.awcur, '12060000040404040404040404040404');
});

test('clicks on an empty hole or on the computer\'s row do nothing', () => {
  const game = createXawele(createRandom(1));
  assert.deepEqual([...game.button1(8)], []);
});

test('holes are found where they are drawn', () => {
  assert.equal(holeAt(60, 170), 0);
  assert.equal(holeAt(610, 170), 5);
  assert.equal(holeAt(610, 60), 6);
  assert.equal(holeAt(60, 60), 11);
  assert.equal(holeAt(115, 115), -1);
});
