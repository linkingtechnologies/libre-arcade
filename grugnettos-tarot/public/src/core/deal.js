// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// One deal, from the bids to the score. It owns the rules and the hidden cards: players only
// see observation(seat), and apply() refuses anything the rules do not allow.
// Seats 0..3 play in turn (counter-clockwise at the table); seat 0 is the bottom one.

import { DECK, isKing, isOudler, isTrump, oudlerCount, pointsOf, totalPoints } from './cards.js';
import { discardFault, forcedTrumps, handfulOf, isPetitSec, legalCards, trickWinner } from './rules.js';
import { GARDE, GARDE_SANS, PASS, scoreDeal } from './score.js';
import { shuffled } from './random.js';

const HAND_SIZE = 18;
const TRICKS = 18;
const next = (seat) => (seat + 1) % 4;

/** Four hands of 18 and the dog; a deal with a "petit sec" is cancelled and dealt again. */
export function dealCards(random) {
  for (;;) {
    const cards = shuffled(DECK, random);
    const hands = [0, 1, 2, 3].map((seat) => cards.slice(seat * HAND_SIZE, (seat + 1) * HAND_SIZE));
    if (!hands.some(isPetitSec)) return { hands, dog: cards.slice(4 * HAND_SIZE) };
  }
}

export class Deal {
  constructor({ number = 0, dealer = 3, hands, dog }) {
    this.number = number;
    this.dealer = dealer;
    this.hands = hands.map((hand) => [...hand]);
    this.dog = [...dog];
    this.phase = 'bid';
    this.turn = next(dealer);
    this.bids = [];
    this.highest = PASS;
    this.taker = null;
    this.contract = PASS;
    this.discard = [];
    this.tricks = [];
    this.trick = { leader: next(dealer), cards: [] };
    this.takerPoints = 0;
    this.takerOudlers = 0;
    this.petitAuBout = null;
    this.handfuls = []; // shown by a player before its first card
    this.slam = false; // whether the taker announced it
    this.result = null;
  }

  /** Everything seat is allowed to know. */
  observation(seat) {
    const bidsOver = this.phase !== 'bid';
    const dogShown = bidsOver && this.contract !== PASS && this.contract <= GARDE;
    return {
      deal: this.number,
      dealer: this.dealer,
      seat,
      phase: this.phase,
      turn: this.turn,
      hand: [...this.hands[seat]],
      bids: this.bids.map((bid) => ({ ...bid })),
      highest: this.highest,
      taker: this.taker,
      contract: this.contract,
      dog: dogShown ? [...this.dog] : null,
      discard: seat === this.taker ? [...this.discard] : null,
      shownTrumps: this.discard.filter(isTrump),
      tricks: this.tricks.map((trick) => ({ leader: trick.leader, cards: [...trick.cards], winner: trick.winner })),
      trick: { leader: this.trick.leader, cards: [...this.trick.cards] },
      legal: seat === this.turn ? this.legal() : [],
      slam: this.slam,
      handfuls: this.handfuls.map((shown) => ({ ...shown, cards: [...shown.cards] })),
      handful: seat === this.turn ? this.handful() : null,
    };
  }

  /** The handful the player in turn may show now, or null: only before its first card. */
  handful() {
    if (this.phase !== 'play' || this.tricks.length || this.handfuls.some((shown) => shown.seat === this.turn)) return null;
    return handfulOf(this.hands[this.turn], this.turn === this.taker ? this.discard : []);
  }

  declareHandful() {
    const shown = this.handful();
    if (!shown) throw new Error('there is no handful to show');
    this.handfuls.push({ seat: this.turn, ...shown });
  }

  /** The taker may announce a slam once the discard is made, before the first card. */
  get maySlam() {
    return this.phase === 'play' && !this.slam && !this.tricks.length && !this.trick.cards.length;
  }

  /** Whoever announces a slam leads, whoever dealt. */
  announceSlam() {
    if (!this.maySlam) throw new Error('it is too late to announce a slam');
    this.slam = true;
    this.trick = { leader: this.taker, cards: [] };
    this.turn = this.taker;
  }

  /** The bids or cards the player in turn may choose; for the discard, the cards it may pick from. */
  legal() {
    const hand = this.hands[this.turn];
    if (this.phase === 'bid') return [PASS, 1, 2, 3, 4].filter((bid) => bid === PASS || bid > this.highest);
    if (this.phase === 'discard') {
      const trumpsAllowed = forcedTrumps(hand) > 0;
      return hand.filter((card) => !isOudler(card) && !isKing(card) && (trumpsAllowed || !isTrump(card)));
    }
    if (this.phase === 'play') return legalCards(hand, this.trick.cards);
    return [];
  }

  /** Why the action is not allowed, or null. */
  fault(action) {
    if (this.phase === 'bid') {
      if (action?.type !== 'BID') return 'a bid is expected';
      return this.legal().includes(action.bid) ? null : 'the bid does not raise';
    }
    if (this.phase === 'discard') {
      if (action?.type !== 'DISCARD' || !Array.isArray(action.cards)) return 'a discard is expected';
      return discardFault(this.hands[this.turn], action.cards);
    }
    if (this.phase === 'play') {
      if (action?.type !== 'PLAY_CARD') return 'a card is expected';
      return this.legal().includes(action.card) ? null : 'that card cannot be played';
    }
    return 'the deal is over';
  }

  apply(action) {
    const fault = this.fault(action);
    if (fault) throw new Error(fault);
    if (this.phase === 'bid') this.#bid(action.bid);
    else if (this.phase === 'discard') this.#discard(action.cards);
    else this.#play(action.card);
  }

  #bid(bid) {
    this.bids.push({ seat: this.turn, bid });
    if (bid > this.highest) {
      this.highest = bid;
      this.taker = this.turn;
    }
    this.turn = next(this.turn);
    if (this.bids.length < 4) return;
    if (this.taker === null) {
      this.phase = 'done';
      this.result = { passed: true, scores: [0, 0, 0, 0] };
      return;
    }
    this.contract = this.highest;
    if (this.contract <= GARDE) {
      this.hands[this.taker].push(...this.dog);
      this.phase = 'discard';
      this.turn = this.taker;
    } else this.#startPlay();
  }

  #discard(cards) {
    this.discard = [...cards];
    this.hands[this.taker] = this.hands[this.taker].filter((card) => !cards.includes(card));
    this.#startPlay();
  }

  #startPlay() {
    this.phase = 'play';
    this.turn = this.trick.leader;
  }

  #play(card) {
    const hand = this.hands[this.turn];
    hand.splice(hand.indexOf(card), 1);
    this.trick.cards.push(card);
    if (this.trick.cards.length < 4) this.turn = next(this.turn);
    else this.#closeTrick();
  }

  #closeTrick() {
    const { leader, cards } = this.trick;
    const last = this.tricks.length === TRICKS - 1;
    const sideOf = (seat) => seat === this.taker;
    const sweeping = last && this.tricks.every((trick) => sideOf(trick.winner) === sideOf(leader));
    const excuseWins = sweeping && cards[0] === 'X';
    const winner = (leader + trickWinner(cards, excuseWins)) % 4;
    const takerWins = winner === this.taker;
    // Whether one side has now taken every trick.
    const slam = last && this.tricks.every((trick) => sideOf(trick.winner) === takerWins);
    for (let i = 0; i < 4; i++) {
      const card = cards[i];
      let toTaker = takerWins;
      if (card === 'X') {
        // The Excuse stays with its side, which gives a half-point card in exchange;
        // in the last trick it changes side instead, unless there is a slam.
        const takerPlayed = (leader + i) % 4 === this.taker;
        const changes = last && !slam;
        toTaker = changes ? !takerPlayed : takerPlayed;
        if (!changes && takerPlayed !== takerWins) this.takerPoints += takerPlayed ? -0.5 : 0.5;
      }
      if (toTaker) {
        this.takerPoints += pointsOf(card);
        if (isOudler(card)) this.takerOudlers++;
      }
    }
    // With the Excuse kept for the end of a slam, the 1 played just before counts as last.
    const oneBefore = excuseWins && this.tricks.at(-1).cards.includes('T1');
    if (last && (cards.includes('T1') || oneBefore)) this.petitAuBout = takerWins ? 'taker' : 'defence';
    this.tricks.push({ leader, cards, winner });
    this.trick = { leader: winner, cards: [] };
    this.turn = winner;
    if (last) this.#finish();
  }

  #finish() {
    // The discard, or the unseen dog in a garde sans, counts for the taker;
    // in a garde contre the dog counts for the defence.
    let extra = [];
    if (this.contract <= GARDE) extra = this.discard;
    else if (this.contract === GARDE_SANS) extra = this.dog;
    this.takerPoints += totalPoints(extra);
    this.takerOudlers += oudlerCount(extra);
    this.phase = 'done';
    const taken = this.tricks.filter((trick) => trick.winner === this.taker).length;
    let slam = null;
    if (taken === TRICKS) slam = 'taker';
    else if (taken === 0) slam = 'defence';
    this.result = {
      passed: false,
      taker: this.taker,
      contract: this.contract,
      takerPoints: this.takerPoints,
      oudlers: this.takerOudlers,
      petitAuBout: this.petitAuBout,
      slam,
      slamAnnounced: this.slam,
      ...scoreDeal({
        taker: this.taker,
        contract: this.contract,
        takerPoints: this.takerPoints,
        oudlers: this.takerOudlers,
        petitAuBout: this.petitAuBout,
        handfuls: this.handfuls.reduce((sum, shown) => sum + shown.bonus, 0),
        slam,
        slamAnnounced: this.slam,
      }),
    };
  }
}
