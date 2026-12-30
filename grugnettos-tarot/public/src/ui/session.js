// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// A match as the person at seat 0 sees it unfold: whose move it is, when to stop and look, and
// the running totals. No DOM here.

import { Deal, dealCards } from '../core/deal.js';
import { takeTurn } from '../core/referee.js';
import { GARDE } from '../core/score.js';
import { systemRandom } from '../core/random.js';
import { TarotClubPlayer } from '../players/tarotclub/adapter.js';
import { TaroTuxPlayer } from '../players/tarotux/adapter.js';
import { TntPlayer } from '../players/tnt/adapter.js';

export const PERSON = 0;

/**
 * The opponents of each level. TarotClub is the easy one: it takes often and fails about two
 * contracts out of three. Tiny 'Nux is the hard one: it beat the other two in the arena.
 */
export const LEVELS = {
  easy: () => new TarotClubPlayer(),
  normal: (random) => new TaroTuxPlayer({ random }),
  hard: () => new TntPlayer(),
};

const opponents = (level, random) => [null, ...[1, 2, 3].map(() => LEVELS[level](random))];

export class Match {
  constructor({ random = systemRandom, level = 'normal', totals = [0, 0, 0, 0], dealer = 3, number = 0 } = {}) {
    this.random = random;
    // The computer players live as long as the match: TaroTux remembers its plans between deals.
    this.level = Object.hasOwn(LEVELS, level) ? level : 'normal';
    this.players = opponents(this.level, random);
    this.totals = [...totals];
    this.dealer = dealer;
    this.number = number;
  }

  /** Deals the next hand. */
  newDeal() {
    return new Table(this, dealCards(this.random));
  }

  /**
   * Changes the opponents. A deal in which the person has not moved yet starts again, with the
   * same cards, against the new ones; otherwise they sit down at the next deal. Returns the table.
   */
  setLevel(level, table) {
    if (level === this.level) return table;
    this.level = level;
    this.players = opponents(level, this.random);
    return table.acted ? table : new Table(this, table.cards);
  }

  /** Adds a finished deal to the totals and passes the deal on. */
  record(deal) {
    this.totals = this.totals.map((total, seat) => total + deal.result.scores[seat]);
    this.dealer = (deal.dealer + 1) % 4;
    this.number = deal.number + 1;
  }

  save() {
    return { level: this.level, totals: this.totals, dealer: this.dealer, number: this.number };
  }
}

export class Table {
  constructor(match, cards) {
    this.match = match;
    this.cards = cards;
    this.deal = new Deal({ ...cards, number: match.number, dealer: match.dealer });
    // The opponents of this deal: a change of level does not swap them in the middle of it.
    this.players = match.players;
    this.level = match.level;
    this.acted = false;
    this.dogSeen = false;
    this.announceSeen = false; // the person, as taker, has passed the chance of a slam
    this.held = null; // a complete trick, left on the table until collected
    this.recorded = false;
    this.busy = false;
    this.faults = 0;
  }

  /** 'bid', 'dog', 'discard', 'announce', 'play', 'trick' or 'over'. */
  get stage() {
    const { deal } = this;
    if (this.held) return 'trick';
    if (deal.phase === 'done') return 'over';
    if (deal.phase !== 'bid' && deal.contract <= GARDE && !this.dogSeen) return 'dog';
    // Without the dog there is no discard, where a slam is announced otherwise: stop and ask.
    if (deal.contract > GARDE && deal.taker === PERSON && deal.maySlam && !this.announceSeen) return 'announce';
    return deal.phase;
  }

  /** Whether the computer has to move now. */
  get computerToMove() {
    return ['bid', 'discard', 'play'].includes(this.stage) && this.deal.turn !== PERSON;
  }

  get personToMove() {
    return ['bid', 'discard', 'play'].includes(this.stage) && this.deal.turn === PERSON;
  }

  view() {
    return this.deal.observation(PERSON);
  }

  /** The person's move. Throws when the rules do not allow it. */
  act(action) {
    if (!this.personToMove) throw new Error('not your turn');
    const tricks = this.deal.tricks.length;
    this.deal.apply(action);
    this.acted = true;
    this.#after(tricks);
  }

  /** The person shows the handful, before its first card. */
  declareHandful() {
    if (!this.personToMove) throw new Error('not your turn');
    this.deal.declareHandful();
    this.acted = true;
  }

  /** The person, who is the taker, announces a slam before the first card. */
  announceSlam() {
    if (this.deal.taker !== PERSON) throw new Error('only the taker announces a slam');
    this.deal.announceSlam();
  }

  async computerTurn() {
    if (!this.computerToMove || this.busy) return;
    this.busy = true;
    const tricks = this.deal.tricks.length;
    try {
      const fault = await takeTurn(this.deal, this.players[this.deal.turn], this.match.random);
      if (fault) this.faults++;
    } finally {
      this.busy = false;
    }
    this.#after(tricks);
  }

  /** The dog has been seen, the trick collected, or the slam left alone. */
  acknowledge() {
    if (this.held) this.held = null;
    else if (this.stage === 'dog') this.dogSeen = true;
    else if (this.stage === 'announce') this.announceSeen = true;
  }

  #after(tricks) {
    if (this.deal.tricks.length > tricks) this.held = this.deal.tricks.at(-1);
    if (this.deal.phase === 'done' && !this.recorded) {
      this.recorded = true;
      this.match.record(this.deal);
    }
  }
}
