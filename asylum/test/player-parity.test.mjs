// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Player layer: the player's routines and what they call against the same D2 routines of
// the shipped GameCode, at the moments the game calls them, on the game's own state (tools/m3/player-parity.mjs). The
// full run (four scenarios, every variant) is `node tools/m3/player-parity.mjs`, written to
// evidence/m3/player-parity.json; this test runs Psyche with every variant, and checks the committed evidence.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runPlayerParity, SCENARIOS, VARIANTS } from '../tools/m3/player-parity.mjs';
import { ROOT } from '../tools/m2/state.mjs';

test('Psyche: every player routine and variant leaves the same state as the original', { timeout: 600000 }, () => {
  const sc = { ...SCENARIOS.find((s) => s.id === 'psyche'), maxMs: 12000 };
  const r = runPlayerParity(sc, { limit: 40, variants: VARIANTS });
  assert.deepEqual(r.codeDataDiffs, [], 'the engine\'s code-area tables are the game\'s');
  let n = 0;
  for (const [name, s] of Object.entries(r.routines)) { n += s.compared; assert.equal(s.differing, 0, `${name}: ${JSON.stringify(s.first[0])}`); }
  for (const [name, s] of Object.entries(r.variants)) { n += s.compared; assert.equal(s.differing, 0, `variant ${name}: ${JSON.stringify(s.first[0])}`); }
  assert.ok(n > 1500, `${n} comparisons`);
  assert.equal(r.routines.plmove.executed, r.routines.plmove.instructions, 'every instruction of plmove was executed by the original');
});

test('the committed full run (evidence/m3/player-parity.json) has no difference', () => {
  const e = JSON.parse(readFileSync(join(ROOT, 'evidence/m3/player-parity.json'), 'utf8'));
  assert.equal(e.differing, 0);
  assert.ok(e.comparisons >= 30000, `${e.comparisons}`);
  assert.deepEqual(e.codeDataDiffs, []);
});
