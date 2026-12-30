// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Tiny 'Nux Tarot's player at our table. The original keeps its hand as a list and takes the first
// card that suits it, so the order of that list is rebuilt here at each turn: the order of the
// deal, or by value for a taker who has had the dog.

import { isTrump, rankOf, suitOf } from '../../core/cards.js';
import { GARDE } from '../../core/score.js';
import { byValue, CLUB, ComputerPlayer, DIAMOND, HEART, makeCard, SPADE, TRUMP } from './computer-player.js';

const COLOURS = { S: SPADE, H: HEART, C: CLUB, D: DIAMOND };

export function toCard(id) {
  const card = id === 'X' ? makeCard(TRUMP, 0) : makeCard(isTrump(id) ? TRUMP : COLOURS[suitOf(id)], rankOf(id));
  return { ...card, id };
}

export class TntPlayer {
  constructor() {
    this.ai = new ComputerPlayer();
    this.dealt = [];
  }

  chooseAction(observation) {
    this.ai.seat = observation.seat;
    this.ai.taker = observation.taker ?? 0;
    if (observation.phase === 'bid') return this.#bid(observation);
    if (observation.phase === 'discard') return this.#discard(observation);
    return this.#play(observation);
  }

  // Every seat bids once in every deal, before anything else: the deal starts here.
  #bid({ hand, highest }) {
    this.dealt = [...hand];
    this.ai.hand = this.dealt.map(toCard);
    return { type: 'BID', bid: this.ai.selectBid(highest) };
  }

  #discard({ dog }) {
    this.ai.hand = this.dealt.map(toCard);
    return { type: 'DISCARD', cards: this.ai.receiveDog(dog.map(toCard)).map((card) => card.id) };
  }

  #play({ seat, hand, taker, contract, dog, trick }) {
    const hadDog = seat === taker && contract <= GARDE;
    let list = this.dealt.map(toCard);
    if (hadDog) list = [...list, ...dog.map(toCard)].sort(byValue);
    const held = new Set(hand);
    list = list.filter((card) => held.has(card.id));
    const table = [null, null, null, null];
    trick.cards.forEach((id, i) => { table[(trick.leader + i) % 4] = toCard(id); });
    // The planned card is remembered by name: the list is new at each turn.
    const planned = this.ai.planned?.id;
    this.ai.planned = planned ? list.find((card) => card.id === planned) ?? null : null;
    this.ai.hand = list;
    return { type: 'PLAY_CARD', card: this.ai.selectCard(trick.leader, table).id };
  }
}
