// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { DECK } from '../public/src/core/cards.js';
import { seededRandom } from '../public/src/core/random.js';
import { fromName, toName } from '../public/src/players/tarotclub/adapter.js';
import { createTarotLib } from '../public/src/players/tarotclub/tarotlib.js';
import { compare } from '../tools/tarotclub-oracle.js';
import { generate, target } from '../tools/vendor-tarotclub.mjs';

test('tarotlib.js is the frozen sources, as generated', () => {
  assert.equal(readFileSync(target, 'utf8').replaceAll('\r\n', '\n'), generate());
});

test('every card has one name in TarotClub', () => {
  assert.deepEqual(DECK.map(toName).map(fromName), [...DECK]);
  assert.equal(toName('X'), '00-T');
});

for (const others of [0, 2]) {
  test(`the port answers as the original does, with ${others} random players at the table`, async () => {
    const stats = await compare({ deals: 300, random: seededRandom(3), others });
    assert.deepEqual(stats.differences, []);
    assert.ok(stats.discards > 0 && stats.cards > 0);
    assert.ok(stats.threw > 0 && stats.illegalCards > 0, 'the original\'s mistakes are reproduced too');
  });
}

test('the original never remembers that a player is void', () => {
  const player = new (createTarotLib().Player)(0);
  player.setMissedSuit('S');
  assert.equal(player.hasMissedSuit(), false);
});
