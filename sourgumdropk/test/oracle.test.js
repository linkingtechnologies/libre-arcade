// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The screens the original program showed for a set of scripts (test/fixtures/oracle.json, written by
// `node tools/compare.mjs --write`), against what the port shows for the same scripts.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { play } from '../tools/scenarios.mjs';

const fixtures = JSON.parse(readFileSync(new URL('fixtures/oracle.json', import.meta.url), 'utf8'));

test('the fixtures hold the original’s screens', () => {
  assert.ok(fixtures.length >= 80);
  assert.ok(fixtures.reduce((n, f) => n + f.hashes.length, 0) > 7000);
});

for (let from = 0; from < fixtures.length; from += 10)
  test(`scripts ${from}–${from + 9} show the same screens as the original`, async () => {
    for (const [i, { script, hashes }] of fixtures.slice(from, from + 10).entries()) {
      const port = await play(script);
      assert.deepEqual(port.hashes, hashes, `script ${from + i}, puzzle ${script.puzzle}`);
    }
  });
