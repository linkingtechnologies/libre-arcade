// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The rules, the score and the engine, after specs/rules.md.

import test from 'node:test';
import assert from 'node:assert/strict';
import { DECK, totalPoints } from '../public/src/core/cards.js';
import { discardFault, handfulOf, isPetitSec, legalCards, trickWinner } from '../public/src/core/rules.js';
import { scoreDeal } from '../public/src/core/score.js';
import { Deal, dealCards } from '../public/src/core/deal.js';
import { playDeal } from '../public/src/core/referee.js';
import { seededRandom } from '../public/src/core/random.js';
import { RandomPlayer } from '../public/src/players/random.js';
import { TaroTuxPlayer } from '../public/src/players/tarotux/adapter.js';

const sorted = (cards) => [...cards].sort();

test('the deck is 78 cards worth 91 points', () => {
  assert.equal(new Set(DECK).size, 78);
  assert.equal(totalPoints(DECK), 91);
});

test('follow suit, else trump, and go over the highest trump', () => {
  const hand = ['C3', 'C9', 'T4', 'T12', 'H2', 'X'];
  assert.deepEqual(sorted(legalCards(hand, ['C5'])), ['C3', 'C9', 'X']); // no obligation to beat a suit
  assert.deepEqual(sorted(legalCards(hand, ['S5'])), ['T12', 'T4', 'X']);
  assert.deepEqual(sorted(legalCards(hand, ['S5', 'T8'])), ['T12', 'X']);
  assert.deepEqual(sorted(legalCards(hand, ['S5', 'T20'])), ['T12', 'T4', 'X']); // cannot go over: any trump
  assert.deepEqual(sorted(legalCards(hand, ['T8'])), ['T12', 'X']);
  assert.deepEqual(sorted(legalCards(['H2', 'D4'], ['S5'])), ['D4', 'H2']);
  assert.deepEqual(legalCards(hand, []), hand);
});

test('after a led Excuse the next card sets the suit', () => {
  const hand = ['C3', 'H9', 'T4'];
  assert.deepEqual(legalCards(hand, ['X']), hand);
  assert.deepEqual(legalCards(hand, ['X', 'H5']), ['H9']);
});

test('the highest trump takes the trick, else the highest card of the suit; never the Excuse', () => {
  assert.equal(trickWinner(['C5', 'C14', 'C9', 'H14']), 1);
  assert.equal(trickWinner(['C14', 'T1', 'T2', 'C9']), 2);
  assert.equal(trickWinner(['X', 'D3', 'D9', 'S14']), 2);
});

test('no King or oudler in the discard, and trumps only when unavoidable', () => {
  const hand = ['C14', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'T1', 'T5', 'X'];
  assert.equal(discardFault(hand, ['C2', 'C3', 'C4', 'C5', 'C6', 'C7']), null);
  assert.ok(discardFault(hand, ['C14', 'C3', 'C4', 'C5', 'C6', 'C7']));
  assert.ok(discardFault(hand, ['T5', 'C3', 'C4', 'C5', 'C6', 'C7']));
  assert.ok(discardFault(hand, ['X', 'C3', 'C4', 'C5', 'C6', 'C7']));
  const trumps = ['C2', 'C3', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10'];
  assert.equal(discardFault(trumps, ['C2', 'C3', 'T5', 'T6', 'T7', 'T8']), null);
  assert.ok(discardFault(trumps, ['C2', 'T5', 'T6', 'T7', 'T8', 'T9']), 'every other card goes first');
});

test('a lone 1 of trumps without the Excuse cancels the deal', () => {
  assert.ok(isPetitSec(['T1', 'C2']));
  assert.ok(!isPetitSec(['T1', 'X', 'C2']));
  assert.ok(!isPetitSec(['T1', 'T2']));
});

test('score: 25 plus the difference, times the contract, three times for the taker', () => {
  // The FFT's own example: a garde made by 8 with the petit au bout.
  const made = scoreDeal({ taker: 0, contract: 2, takerPoints: 49, oudlers: 2, petitAuBout: 'taker' });
  assert.deepEqual([made.value, made.scores], [86, [258, -86, -86, -86]]);
  const lost = scoreDeal({ taker: 2, contract: 1, takerPoints: 40, oudlers: 2, petitAuBout: null });
  assert.deepEqual([lost.value, lost.scores], [-26, [26, 26, -78, 26]]);
  // A half point goes to the winning side.
  assert.equal(scoreDeal({ taker: 0, contract: 1, takerPoints: 40.5, oudlers: 2, petitAuBout: null }).value, -26);
  assert.equal(scoreDeal({ taker: 0, contract: 1, takerPoints: 41.5, oudlers: 2, petitAuBout: null }).value, 26);
});

test('the engine refuses what the rules do not allow', () => {
  const deal = new Deal({ ...dealCards(seededRandom(1)), dealer: 3 });
  assert.equal(deal.turn, 0);
  assert.throws(() => deal.apply({ type: 'PLAY_CARD', card: deal.hands[0][0] }));
  deal.apply({ type: 'BID', bid: 2 });
  assert.throws(() => deal.apply({ type: 'BID', bid: 1 }), /raise/);
});

test('a player only sees its own cards', () => {
  const deal = new Deal({ ...dealCards(seededRandom(2)), dealer: 3 });
  const seen = JSON.stringify(deal.observation(1));
  for (const card of [...deal.hands[0], ...deal.dog]) assert.ok(!seen.includes(`"${card}"`), card);
});

test('400 deals with ported and random players stay legal and add up', async () => {
  const random = seededRandom(3);
  const players = [new TaroTuxPlayer({ random }), new TaroTuxPlayer({ random }), new TaroTuxPlayer({ random }), new RandomPlayer({ random })];
  let played = 0;
  for (let number = 0; number < 400; number++) {
    const deal = new Deal({ ...dealCards(random), number, dealer: number % 4 });
    const { result, faults } = await playDeal(deal, players, random);
    for (const fault of faults) assert.doesNotMatch(fault.fault, /failed/);
    assert.equal(result.scores.reduce((a, b) => a + b, 0), 0);
    if (result.passed) continue;
    played++;
    const tricks = deal.tricks.flatMap((trick) => trick.cards);
    const aside = deal.contract <= 2 ? deal.discard : deal.dog;
    assert.equal(new Set([...tricks, ...aside]).size, 78);
    assert.ok(result.takerPoints >= 0 && result.takerPoints <= 91);
  }
  assert.ok(played > 200);
});

test('handfuls and slams are added after the contract, as in the examples of the FFT', () => {
  const value = (deal) => scoreDeal({ taker: 0, petitAuBout: null, ...deal }).value;
  assert.equal(value({ contract: 2, takerPoints: 49, oudlers: 2, petitAuBout: 'taker', handfuls: 20 }), 106);
  assert.equal(value({ contract: 3, takerPoints: 45, oudlers: 2, petitAuBout: 'defence' }), 76);
  assert.equal(value({ contract: 1, takerPoints: 34, oudlers: 2, petitAuBout: 'taker', handfuls: 20 }), -42);
  assert.equal(value({ contract: 2, takerPoints: 52, oudlers: 2, handfuls: 20 }), 92);
  const slam = { contract: 2, takerPoints: 87, oudlers: 2, petitAuBout: 'taker', handfuls: 20, slam: 'taker' };
  assert.deepEqual(scoreDeal({ taker: 0, ...slam, slamAnnounced: true }).scores, [1746, -582, -582, -582]);
  assert.equal(value(slam), 382);
  assert.equal(value({ contract: 1, takerPoints: 56, oudlers: 0, slamAnnounced: true }), 25 - 200);
  assert.equal(value({ contract: 1, takerPoints: 0, oudlers: 0, slam: 'defence' }), -81 - 200);
});

test('a handful is 10, 13 or 15 trumps, the Excuse standing for a missing one', () => {
  const trumps = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => `T${from + i}`);
  assert.equal(handfulOf([...trumps(1, 9), 'C2']), null);
  assert.deepEqual(handfulOf([...trumps(1, 9), 'X']).cards.slice(-2), ['T1', 'X']);
  const eleven = handfulOf([...trumps(1, 11), 'X']);
  assert.deepEqual([eleven.size, eleven.bonus, eleven.cards.includes('X'), eleven.cards.includes('T1')], [10, 20, false, false]);
  assert.equal(handfulOf(trumps(1, 13)).bonus, 30);
  // A taker with four Kings and 15 trumps had to discard one, and shows it again.
  const kings = ['C14', 'S14', 'H14', 'D14'];
  assert.equal(handfulOf([...trumps(2, 15), ...kings], ['T16']).size, 15);
  assert.equal(handfulOf([...trumps(2, 15), 'C14'], ['T16']).size, 13);
});

test('a slam: the announcer leads, the Excuse wins the last trick and the 1 before it counts as last', () => {
  const taker = ['X', 'T1', ...Array.from({ length: 16 }, (_, i) => `T${i + 6}`)];
  const small = ['T2', 'T3', 'T4', 'T5'];
  const rest = DECK.filter((card) => !taker.includes(card) && !small.includes(card));
  const hands = [taker, [...small.slice(0, 2), ...rest.slice(0, 16)], [...small.slice(2), ...rest.slice(16, 32)], rest.slice(32, 50)];
  const deal = new Deal({ dealer: 1, hands, dog: rest.slice(50) });
  for (const bid of [0, 0, 4, 0]) deal.apply({ type: 'BID', bid }); // seats 2, 3, 0, 1
  deal.announceSlam();
  assert.deepEqual([deal.turn, deal.trick.leader], [0, 0]);
  assert.equal(deal.handful().size, 15);
  deal.declareHandful();
  assert.equal(deal.handful(), null);
  const lead = [...Array.from({ length: 16 }, (_, i) => `T${21 - i}`), 'T1', 'X'];
  while (deal.phase === 'play') deal.apply({ type: 'PLAY_CARD', card: deal.turn === 0 ? lead[deal.tricks.length] : deal.legal()[0] });
  const { result } = deal;
  assert.ok(deal.tricks.every((trick) => trick.winner === 0));
  assert.deepEqual([result.slam, result.petitAuBout, result.oudlers], ['taker', 'taker', 3]);
  // Garde contre: the dog stays with the defence. 400 for the slam and 40 for the handful do not multiply.
  assert.equal(result.takerPoints, 91 - totalPoints(rest.slice(50)));
  assert.equal(result.value, (25 + Math.ceil(result.takerPoints - 36)) * 6 + 60 + 40 + 400);
});
