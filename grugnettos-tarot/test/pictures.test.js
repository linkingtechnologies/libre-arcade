// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { DECK, isTrump } from '../public/src/core/cards.js';
import { BACK_PICTURE, pictureIndex, picturePath } from '../public/src/ui/pictures.js';

const read = (index) => readFileSync(new URL(`../public/${picturePath(index)}`, import.meta.url));

test('every card has a picture of its own, and there is a back', () => {
  const indexes = DECK.map(pictureIndex);
  assert.deepEqual([...indexes].sort((a, b) => a - b), Array.from({ length: 78 }, (_, i) => i));
  assert.equal(BACK_PICTURE, 78);
  for (const index of [...indexes, BACK_PICTURE]) {
    const data = read(index);
    assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [79, 123], picturePath(index));
  }
});

test('the order is the one of the files', () => {
  const expected = { C1: 0, C14: 13, S1: 14, H1: 28, D1: 42, D14: 55, T1: 56, T21: 76, X: 77 };
  for (const [card, index] of Object.entries(expected)) assert.equal(pictureIndex(card), index, card);
});

test('the pip and court cards still carry the cardpics licence inside', () => {
  for (const card of DECK.filter((c) => c !== 'X' && !isTrump(c))) {
    assert.match(read(pictureIndex(card)).toString('latin1'), /licence GPL v2 or later/, card);
  }
});
