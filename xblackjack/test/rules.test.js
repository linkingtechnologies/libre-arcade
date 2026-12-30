// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, formatG } from '../public/src/game.js';
import { options } from '../public/src/options.js';
import { glibcRand } from '../public/src/rand.js';
import { cardX, cardY } from '../public/src/draw.js';

test('rand() is glibc\'s', () => {
  const rand = glibcRand(1);
  assert.deepEqual([rand(), rand(), rand()], [1804289383, 846930886, 1681692777]);
});

test('money is written like printf("%g")', () => {
  assert.deepEqual([0, 200, 0.5, 214.5, 140424.5, 1303420, 1000000].map(formatG),
    ['0', '200', '0.5', '214.5', '140424', '1.30342e+06', '1e+06']);
});

test('the deal of seed 188, seen on the original\'s screen: K K against an ace', () => {
  const game = new Game({ seed: 188 });
  game.placeBet(1);
  assert.deepEqual(game.areas.dealer, ['1:3:0', '2:back', '1:3:0']);
  assert.deepEqual(game.areas.player, ['1:3:12', '2:1:12']);
  assert.equal(game.message, 'Insurance costs $0.5');
});

test('the buttons do nothing while a question is up', () => {
  const game = new Game({ seed: 188 });
  game.placeBet(1);
  const before = game.snapshot();
  game.hit();
  game.stand();
  game.placeBet(5);
  assert.deepEqual(game.snapshot(), before);
});

test('a bet stays between one and what you have', () => {
  const game = new Game({ seed: 1771 });
  game.placeBet(100000);
  assert.equal(game.bet[1], 200);
});

test('a long autoplay keeps the books straight', () => {
  for (const decks of [1, 8]) {
    const game = new Game({ seed: 20261230, decks });
    game.setAutoplay(60);
    for (let i = 0; i < 20000 && game.autoplay; i++) game.tick();
    assert.ok(game.played > 100);
    assert.equal(game.won + game.lost + game.pushed, game.played);
  }
});

test('the URL gives the original\'s resources', () => {
  assert.deepEqual(options('?bankroll=500&decks=6&betUnit=5&adjustBetUnit=true&seed=42'),
    { seed: 42, bankroll: 500, decks: 6, betUnit: 5, adjustBetUnit: true });
  assert.deepEqual(options('?decks=99&bankroll=-1&betUnit=x', 5000),
    { seed: 5, bankroll: 200, decks: 1, betUnit: 1, adjustBetUnit: false });
});

test('cards are placed as card_x() and card_y() place them', () => {
  assert.deepEqual([1, 2, 7, 11].map((n) => cardX(n, 341)), [10, 50, 252, 413]);
  assert.deepEqual([cardY(148), cardY(149)], [12, 13]);
});
