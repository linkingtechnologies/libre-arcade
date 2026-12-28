// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import assert from 'node:assert/strict';
import test from 'node:test';
import { Pokey } from '../public/src/pokey.js';

const second = (writes) => new Pokey(44100).render(new Float32Array(44100), writes);
const crossings = (samples) => { let n = 0; for (let i = 1; i < samples.length; i++) if (samples[i - 1] < 0 !== samples[i] < 0) n++; return n; };

test('a pure tone has the frequency of its divider: 63.9 kHz / 2 / (AUDF + 1)', () => {
  const hz = crossings(second([[0, 99, 0], [1, 0xa8, 0]])) / 2;
  assert.ok(Math.abs(hz - 63921 / 200) < 3, String(hz));
});

test('volume zero is silent, the loudest single voice stays within range, noise is not a tone', () => {
  assert.ok(second([[0, 40, 0], [1, 0xa0, 0]]).every((v) => v === 0));
  assert.ok(second([[0, 40, 0], [1, 0xaf, 0]]).every((v) => Math.abs(v) <= 0.25));
  const noise = crossings(second([[0, 40, 0], [1, 0x8a, 0]])), tone = crossings(second([[0, 40, 0], [1, 0xaa, 0]]));
  assert.ok(noise > 0 && noise < tone);
});

test('a write takes effect at its moment in the buffer', () => {
  const out = second([[0, 40, 0.5], [1, 0xaf, 0.5]]);
  assert.ok(out.subarray(0, 22000).every((v) => v === 0));
  assert.ok(out.subarray(22100).some((v) => v !== 0));
});
