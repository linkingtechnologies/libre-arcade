// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Replays a deal traced from the original and asks the port for each decision, through the same
// adapter the game uses. The original's cards are followed whether or not they were legal.

import { DECK } from '../../public/src/core/cards.js';
import { discardFault, legalCards, trickWinner } from '../../public/src/core/rules.js';
import { TaroTuxPlayer } from '../../public/src/players/tarotux/adapter.js';
import { JavaRandom } from './java-random.js';

const names = (indices) => indices.map((i) => DECK[i]);

export function newReplay() {
  // illegal*: how often the original broke a rule, reproduced like everything else.
  const stats = { deals: 0, passed: 0, bids: 0, discards: 0, cards: 0, randomDraws: 0, illegalDiscards: 0, illegalCards: 0, differences: [] };
  let players = null;
  let session = null;

  function check(where, expected, actual) {
    if (JSON.stringify(expected) !== JSON.stringify(actual)) stats.differences.push({ ...where, expected, actual });
  }

  function deal(record) {
    if (record.session !== session) {
      session = record.session;
      players = [0, 1, 2, 3].map(() => new TaroTuxPlayer());
    }
    const random = new JavaRandom(record.rng);
    for (const player of players) player.random = random;

    const id = `${record.session}/${record.deal}`;
    const dealt = record.hands.map(names);
    const base = { deal: id, tricks: [], trick: { leader: record.first, cards: [] } };
    stats.deals++;

    record.bids.forEach((bid, j) => {
      const seat = (record.first + j) % 4;
      const action = players[seat].chooseAction({ ...base, phase: 'bid', seat, hand: dealt[seat], highest: 0 });
      check({ deal: id, at: `bid of seat ${seat}` }, bid, action.bid);
      stats.bids++;
    });
    if (!record.contract) {
      stats.passed++;
      return;
    }

    const { taker } = record;
    const hands = dealt.map((hand) => [...hand]);
    if (record.discard) {
      const hand = [...hands[taker], ...names(record.dog)];
      const action = players[taker].chooseAction({ ...base, phase: 'discard', seat: taker, hand, taker });
      check({ deal: id, at: 'discard' }, names(record.discard), action.cards);
      stats.discards++;
      if (discardFault(hand, names(record.discard))) stats.illegalDiscards++;
      hands[taker] = hand.filter((card) => !names(record.discard).includes(card));
    }

    const tricks = [];
    record.tricks.forEach((indices, n) => {
      const cards = names(indices);
      const leader = record.leaders[n];
      for (let i = 0; i < 4; i++) {
        const seat = (leader + i) % 4;
        const action = players[seat].chooseAction({
          deal: id, phase: 'play', seat, taker, hand: [...hands[seat]],
          tricks, trick: { leader, cards: cards.slice(0, i) },
        });
        check({ deal: id, at: `trick ${n + 1}, card ${i + 1}, seat ${seat}` }, cards[i], action.card);
        stats.cards++;
        if (!legalCards(hands[seat], cards.slice(0, i)).includes(cards[i])) stats.illegalCards++;
        hands[seat].splice(hands[seat].indexOf(cards[i]), 1);
      }
      const winner = (leader + trickWinner(cards)) % 4;
      if (n < 17) check({ deal: id, at: `winner of trick ${n + 1}` }, record.leaders[n + 1], winner);
      tricks.push({ leader, cards, winner });
    });
    stats.randomDraws += random.draws;
  }

  return { deal, stats };
}
