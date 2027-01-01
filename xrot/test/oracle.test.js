// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Replays what the original XRot computed and drew (test/fixtures/oracle.json,
// written by `node tools/compare.mjs --write`; CRCs of pictures, not pictures).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { fixed, play } from '../tools/scenarios.mjs';

const fixtures = JSON.parse(readFileSync(new URL('./fixtures/oracle.json', import.meta.url), 'utf8'));

test('every recorded run matches the original, step by step', () => {
  assert.equal(fixtures.runs.length, 36);
  for (const { expect, ...run } of fixtures.runs) assert.deepEqual(play(run), expect, run.name);
});

test('the seven courses are all reached to their goal', () => {
  const goals = fixtures.runs.filter((r) => r.expect.goal).map((r) => r.course);
  assert.deepEqual([...new Set(goals)].sort(), [1, 2, 3, 4, 5, 6, 7]);
});

test('every recorded screen matches the original', () => {
  assert.deepEqual(fixed(), fixtures.screens);
});
