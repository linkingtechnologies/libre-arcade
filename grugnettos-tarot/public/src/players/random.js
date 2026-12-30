// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The yardstick: always passes unless told to bid, and plays any legal card.

import { shuffled, systemRandom } from '../core/random.js';
import { isKing, isOudler, isTrump } from '../core/cards.js';
import { DISCARD_SIZE, forcedTrumps } from '../core/rules.js';

export class RandomPlayer {
  constructor({ random = systemRandom } = {}) {
    this.random = random;
  }

  chooseAction(observation) {
    const { phase, legal, hand } = observation;
    if (phase === 'bid') return { type: 'BID', bid: 0 };
    if (phase === 'play') return { type: 'PLAY_CARD', card: legal[this.random.nextInt(legal.length)] };
    const free = shuffled(hand.filter((card) => !isTrump(card) && !isKing(card) && !isOudler(card)), this.random);
    const trumps = shuffled(hand.filter((card) => isTrump(card) && !isOudler(card)), this.random);
    const forced = forcedTrumps(hand);
    return { type: 'DISCARD', cards: [...free.slice(0, DISCARD_SIZE - forced), ...trumps.slice(0, forced)] };
  }
}
