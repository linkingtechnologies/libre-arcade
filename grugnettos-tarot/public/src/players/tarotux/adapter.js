// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The only place where TaroTux's picture of the game and the engine's observation meet.
// Everything is rebuilt from the observation at each turn, so a card the referee replaced is
// taken into account. Only the strategy stays in the player from one deal to the next.

import { DECK } from '../../core/cards.js';
import { systemRandom } from '../../core/random.js';
import { ComputerPlayer } from './computer-player.js';
import { byHandOrder, Hand, Informations, makeCard, PLAYED, Trick } from './model.js';

export class TaroTuxPlayer {
  constructor({ random = systemRandom } = {}) {
    this.random = random;
    this.ai = null;
  }

  chooseAction(observation) {
    this.ai ??= new ComputerPlayer(observation.seat);
    this.ai.orientation = observation.seat;
    if (observation.phase === 'bid') return this.#bid(observation);
    if (observation.phase === 'discard') return this.#discard(observation);
    return this.#play(observation);
  }

  #hand(cards, owner) {
    return new Hand(cards.map((card) => makeCard(DECK.indexOf(card), owner)).sort(byHandOrder), this.random);
  }

  #bid({ seat, hand, highest }) {
    this.ai.hand = this.#hand(hand, seat);
    const bid = this.ai.chooseContract();
    return { type: 'BID', bid: bid > highest ? bid : 0 };
  }

  #discard({ seat, hand }) {
    this.ai.hand = this.#hand(hand, seat);
    return { type: 'DISCARD', cards: this.ai.makeEcart().map((card) => DECK[card.index]) };
  }

  #play({ seat, hand, taker, tricks, trick }) {
    const played = [...tricks, trick].map(({ leader, cards }) => cards[(seat - leader + 4) % 4]).filter(Boolean);
    this.ai.hand = this.#hand([...hand, ...played], seat);
    this.ai.attacker = taker === seat;
    // The original chooses the taker's strategy once, on the full hand, before the first trick:
    // here that is the taker's first turn, with nothing played yet.
    if (this.ai.attacker && played.length === 0) this.ai.chooseStrategy();
    const gone = new Set(played.map((card) => DECK.indexOf(card)));
    for (const card of this.ai.hand.array) if (gone.has(card.index)) card.state = PLAYED;

    const table = Array.from({ length: 18 }, () => new Trick());
    const informations = new Informations();
    [...tricks, trick].forEach(({ leader, cards }, n) => {
      if (n >= 18) return;
      cards.forEach((card, i) => table[n].setCard(i, makeCard(DECK.indexOf(card), (leader + i) % 4)));
      if (n < tricks.length) informations.update(table[n]);
    });

    const game = { tricks: table, informations, taker, lastSeat: (trick.leader + 3) % 4 };
    const card = this.ai.playCard(tricks.length, trick.cards.length, game);
    return { type: 'PLAY_CARD', card: DECK[card.index] };
  }
}
