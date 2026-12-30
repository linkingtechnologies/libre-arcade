// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The port must decide as the original did, on 400 deals recorded from it (20 sessions of 20).
// `node tools/compare.mjs` runs the original live, which needs Java.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { newReplay } from '../tools/oracle/replay.js';

test('the port takes every decision the original took', () => {
  const replay = newReplay();
  const lines = readFileSync(new URL('./fixtures/original-trace.jsonl', import.meta.url), 'utf8').split('\n');
  for (const line of lines) if (line.trim()) replay.deal(JSON.parse(line));
  const { differences, ...counts } = replay.stats;
  assert.deepEqual(differences.slice(0, 3), []);
  assert.equal(counts.deals, 400);
  // The trace exercises the random choices and the original's rule breaks.
  assert.ok(counts.randomDraws > 0, 'no random draw in the trace');
  assert.ok(counts.illegalCards > 0, 'no illegal card in the trace');
  assert.ok(counts.illegalDiscards > 0, 'no illegal discard in the trace');
});

test('the frozen sources are the ones that were traced', () => {
  const root = new URL('../reference/', import.meta.url);
  const sums = readFileSync(new URL('SHA256SUMS', root), 'utf8').trim().split('\n');
  assert.ok(sums.length >= 40);
  for (const line of sums) {
    const [, hash, path] = line.match(/^([0-9a-f]{64}) [ *](.+)$/);
    assert.equal(createHash('sha256').update(readFileSync(new URL(path, root))).digest('hex'), hash, path);
  }
});
