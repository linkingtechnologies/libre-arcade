// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The port of Tiny 'Nux Tarot's player must answer as the compiled original did, on 120 deals
// recorded from it with one random player at the table. `node tools/tnt-oracle.js` compares the two
// live, which needs a Vala compiler.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { DECK, totalPoints } from '../public/src/core/cards.js';
import { Deal } from '../public/src/core/deal.js';
import { TntPlayer, toCard } from '../public/src/players/tnt/adapter.js';
import { ComputerPlayer } from '../public/src/players/tnt/computer-player.js';

const ACTIONS = {
  bid: (value) => ({ type: 'BID', bid: value }),
  discard: (value) => ({ type: 'DISCARD', cards: value }),
  play: (value) => ({ type: 'PLAY_CARD', card: value }),
};

test('the port takes every decision the original took', () => {
  const lines = readFileSync(new URL('./fixtures/tnt-trace.jsonl', import.meta.url), 'utf8').trim().split('\n');
  const players = [0, 1, 2, 3].map(() => new TntPlayer()); // they last from one deal to the next
  const counts = { bid: 0, discard: 0, play: 0 };
  lines.forEach((line, number) => {
    const { dealer, hands, dog, turns } = JSON.parse(line);
    const deal = new Deal({ number, dealer, hands, dog });
    for (const turn of turns) {
      const { phase, turn: seat } = deal;
      // {r} is what was played: by a random seat, or by the referee when p, the answer, broke a rule.
      const referee = turn !== null && typeof turn === 'object' && !Array.isArray(turn);
      const answer = referee ? turn.p : turn;
      if (answer !== undefined) {
        assert.deepEqual(players[seat].chooseAction(deal.observation(seat)), ACTIONS[phase](answer), `deal ${number}, seat ${seat}`);
        counts[phase]++;
      }
      deal.apply(ACTIONS[phase](referee ? turn.r : turn));
    }
    assert.equal(deal.phase, 'done');
  });
  assert.equal(lines.length, 120);
  assert.ok(counts.bid > 0 && counts.discard > 0 && counts.play > 1000, JSON.stringify(counts));
});

test('a card is worth what it is worth to the engine', () => {
  assert.equal(DECK.map(toCard).reduce((sum, card) => sum + card.value, 0), totalPoints(DECK));
});

test('with nothing left to set aside, the discard ends short instead of looping as the original does', () => {
  const player = new ComputerPlayer();
  const trumps = Array.from({ length: 18 }, (_, i) => `T${i + 1}`);
  player.hand = trumps.map(toCard);
  const aside = player.receiveDog(['H14', 'S14', 'C14', 'D14', 'H2', 'T19'].map(toCard));
  assert.deepEqual(aside.map((card) => card.id), ['H2']);
});
