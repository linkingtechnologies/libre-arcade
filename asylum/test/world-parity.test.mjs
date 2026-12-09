// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// World layer (M4): the objects' routines (aliens, platforms, explosions, bonuses), the
// bullets and projectiles, the collision tables, the fuel-air clouds, waking and saving objects, against the same D2
// routines of the shipped GameCode, at the moments the game calls them and on states with objects written into the
// tables (tools/m4/world-parity.mjs). The full run (four scenarios, every variant) is `node tools/m4/world-parity.mjs`,
// written to evidence/m4/world-parity.json; this test runs Psyche briefly with every variant, and checks the committed
// evidence.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runPlayerParity, SCENARIOS } from '../tools/m3/player-parity.mjs';
import { ROUTINES, VARIANTS } from '../tools/m4/world-parity.mjs';
import { ROOT } from '../tools/m2/state.mjs';

test('Psyche: every world routine and variant leaves the same state as the original', { timeout: 900000 }, () => {
  const sc = { ...SCENARIOS.find((s) => s.id === 'psyche'), maxMs: 12000 };
  const r = runPlayerParity(sc, { routines: ROUTINES, variants: VARIANTS, limit: 25 });
  assert.deepEqual(r.codeDataDiffs, [], 'the engine\'s code-area tables are the game\'s');
  let n = 0;
  for (const [name, s] of Object.entries(r.routines)) { n += s.compared; assert.equal(s.differing, 0, `${name}: ${JSON.stringify(s.first[0])}`); }
  for (const [name, s] of Object.entries(r.variants)) { n += s.compared; assert.equal(s.differing, 0, `variant ${name}: ${JSON.stringify(s.first[0])}`); }
  assert.ok(n > 800, `${n} comparisons`);
  for (const t of ['alien1', 'alien7', 'alien12', 'plat3', 'flyingbonus', 'extender']) assert.ok(r.routines[t].executed > 0, `${t} was executed by the original`);
});

test('the committed full run (evidence/m4/world-parity.json) has no difference and reaches every instruction but the data and dead code', () => {
  const e = JSON.parse(readFileSync(join(ROOT, 'evidence/m4/world-parity.json'), 'utf8'));
  assert.equal(e.differing, 0);
  assert.ok(e.comparisons >= 40000, `${e.comparisons}`);
  // what no comparison executed: table words (EQUD data), and the code no branch reaches
  const known = new Set([
    18725, 18730, // alspintab
    12875, 12880, 12885, 12890, 12895, 12900, // badalmarker: nothing branches to it
    6115, 6120, 7500, 7825, 8095, 8100, 8370, 8375, 8525, // projsplittab, rocketbursttab words; code after unconditional branches
  ]);
  for (const [name, t] of Object.entries(e.routines)) {
    for (const line of t.notExecutedLines) assert.ok(known.has(line) || (name === 'procal' && line >= 13930 && line <= 14115), `${name}: D2 line ${line} was never executed`);
  }
});
