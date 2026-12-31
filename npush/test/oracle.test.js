// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The port against the screens of the original. The digests were written by
// `node tools/compare.mjs --write` from what the original drew; this needs no
// compiler.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { play, scripts } from '../tools/scenarios.mjs';

const kept = JSON.parse(readFileSync(new URL('fixtures/oracle.json', import.meta.url), 'utf8'));
const digest = (frames) => createHash('sha256').update(frames.join('\n')).digest('hex');

test('the scripts are those the original was run with', () => {
  assert.deepEqual(scripts().map((s) => [s.name, s.levels, s.keys]), kept.map((s) => [s.name, s.levels, s.keys]));
});

test('the port draws the screens the original draws', () => {
  for (const script of kept) {
    const frames = play(script).slice(0, script.screens);
    assert.equal(frames.length, script.screens, script.name);
    assert.equal(digest(frames), script.sha256, script.name);
  }
});
