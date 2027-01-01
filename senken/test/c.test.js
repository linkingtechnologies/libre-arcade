// SPDX-License-Identifier: GPL-2.0-only
// The pieces of C that the rules depend on.

import assert from 'node:assert/strict';
import test from 'node:test';
import { atoi, createRand, formatFixed, idiv, msort, toInt, INT_MIN } from '../public/src/rules/c.js';

test('rand() is glibc\'s', () => {
  const rand = createRand(1);
  assert.deepEqual([rand(), rand(), rand(), rand(), rand()], [1804289383, 846930886, 1681692777, 1714636915, 1957747793]);
});

test('conversions and division behave as in C', () => {
  assert.equal(toInt(-2.9), -2);
  assert.equal(toInt(1e20), INT_MIN);
  assert.equal(idiv(-7, 2), -3);
  assert.equal(atoi('  -12abc'), -12);
  assert.equal(atoi('x'), 0);
});

test('printf rounds halves to even', () => {
  assert.equal(formatFixed(0.125, 2), '0.12');
  assert.equal(formatFixed(2.5, 0), '2');
  assert.equal(formatFixed(-1, 1), '-1.0');
});

test('sorting keeps the order glibc keeps', () => {
  const list = [{ k: 1, n: 'a' }, { k: 2, n: 'b' }, { k: 1, n: 'c' }, { k: 2, n: 'd' }];
  // A comparison that never says "equal", as in the rules.
  const sorted = msort(list, (a, b) => (a.k > b.k ? -1 : 1));
  assert.deepEqual(sorted.map((item) => item.n), ['d', 'b', 'c', 'a']);
});
