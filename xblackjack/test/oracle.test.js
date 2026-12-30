// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The fixtures are output of the original program: states recorded by
// tools/oracle/harness.c and the card sheet drawn by tools/oracle/cards.c.
// They run without a C compiler.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { replay } from '../tools/replay.mjs';
import { compareSheet } from '../tools/compare-sheet.mjs';

const fixtures = new URL('./fixtures/', import.meta.url);
const read = (name) => gunzipSync(readFileSync(new URL(name, fixtures)));
const runs = readdirSync(fixtures).filter((name) => name.endsWith('.jsonl.gz'));

test('there are recorded runs', () => assert.ok(runs.length >= 12));

for (const name of runs) {
  test(`same states as the original: ${name.replace('.jsonl.gz', '')}`, () => {
    const lines = read(name).toString('utf8').split('\n');
    const { steps, difference } = replay(lines);
    assert.equal(difference, null);
    assert.ok(steps > 0);
  });
}

test('every card and the back are drawn pixel for pixel like the original', () => {
  assert.deepEqual(compareSheet(read('cards.ppm.gz')), []);
});
