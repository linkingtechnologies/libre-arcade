// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Rendering layer: every drawing routine of the JS engine against the same D2 routine of
// the shipped GameCode, on the same state (tools/m2/parity.mjs). The full run (three zones, 17 frames, 2,788
// comparisons) is `node tools/m2/parity.mjs`, written to evidence/m2/render-parity.json; this test runs two Psyche
// frames with every variant, and checks that the committed evidence has no difference.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runParity, SCENARIOS, ROOT } from '../tools/m2/parity.mjs';

test('Psyche, two frames: every routine and variant leaves the same screen and variables as the original', () => {
  const sc = { ...SCENARIOS.find((s) => s.id === 'psyche'), frames: [165, 300], maxMs: 12500 };
  const out = runParity(sc);
  assert.equal(out.length, 2);
  let n = 0;
  for (const f of out) for (const r of f.results) { n++; assert.equal(r.error, null, `${r.label}`); assert.deepEqual(r.diffs, [], `frame ${f.frame} ${r.label} ${r.variant}${r.poison ? ' (poisoned)' : ''}`); }
  assert.ok(n > 300, `${n} comparisons`);
});

test('the committed full run (evidence/m2/render-parity.json) has no difference', () => {
  const e = JSON.parse(readFileSync(join(ROOT, 'evidence/m2/render-parity.json'), 'utf8'));
  assert.equal(e.differing, 0);
  assert.ok(e.comparisons >= 2788);
});
