// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// TarotClub's bot at our table: the calls its main.js received from the game, built from what a seat
// may know. Cards reach it in the order they were dealt, unsorted, as the original server sent them.

import { isTrump, rankOf, suitOf } from '../../core/cards.js';
import { GARDE } from '../../core/score.js';
import { createTarotLib } from './tarotlib.js';

const TarotLib = createTarotLib();

/** 'C14' is '14-C' there, 'T1' is '01-T' and the Excuse is the trump '00-T'. */
export function toName(card) {
  if (card === 'X') return '00-T';
  return `${String(rankOf(card)).padStart(2, '0')}-${isTrump(card) ? 'T' : suitOf(card)}`;
}

export function fromName(name) {
  if (typeof name !== 'string') return null;
  const [value, suit] = name.split('-');
  return suit === 'T' && Number(value) === 0 ? 'X' : `${suit}${Number(value)}`;
}

const list = (cards) => cards.map(toName).join(';');

export class TarotClubPlayer {
  chooseAction(observation) {
    if (observation.phase === 'bid') return this.#bid(observation);
    if (observation.phase === 'discard') return this.#discard(observation);
    return this.#play(observation);
  }

  // Every seat bids once in every deal, before anything else: the deal starts here.
  #bid({ seat, hand, highest }) {
    this.game ??= new TarotLib.Game();
    this.game.botPlace = seat;
    this.game.initialize();
    this.game.setBotCards(list(hand));
    this.dealt = [...hand];
    this.seen = 0; // cards of this deal already told to the bot
    this.playing = false;
    const bid = this.game.bot.calculateBid();
    return { type: 'BID', bid: bid > highest ? bid : 0 };
  }

  #discard({ dog }) {
    return { type: 'DISCARD', cards: this.game.bot.buildDiscard(list(dog)).split(';').map(fromName) };
  }

  #play({ seat, taker, contract, dog, discard, tricks, trick }) {
    if (!this.playing) {
      this.game.taker = taker;
      this.game.contract = contract;
      // The bot has already dropped its own discard; this only matters if the referee chose another.
      if (seat === taker && contract <= GARDE) {
        this.game.bot.deck.setCards(list([...this.dealt, ...dog].filter((card) => !discard.includes(card))));
      }
      this.playing = true;
    }
    const played = [...tricks, trick].flatMap(({ leader, cards }) => cards.map((card, i) => [card, (leader + i) % 4]));
    for (; this.seen < played.length; this.seen++) {
      const [card, place] = played[this.seen];
      this.game.setPlayedCard(toName(card), place);
    }
    const name = seat === taker ? this.game.playAttackStrategy() : this.game.playDefenseStrategy();
    return { type: 'PLAY_CARD', card: fromName(name) };
  }
}
