// SPDX-FileCopyrightText: 2012 Élisabeth Henry <liz.henry@ouvaton.org>
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// The computer player of Tiny 'Nux Tarot (src/IAPlayer.vala), with what it uses of Card.vala and
// Hand.vala. Ported function by function: see specs/port-map.md.

export const SPADE = 0;
export const HEART = 1;
export const CLUB = 2;
export const DIAMOND = 3;
export const TRUMP = 4;

const KING = 14;

/** Trumps are numbered 0 to 21, the Excuse being 0; the other cards 1 to 14, the King being 14. */
export function makeCard(colour, rank) {
  const oudler = colour === TRUMP && (rank === 0 || rank === 1 || rank === 21);
  let value = oudler ? 4.5 : 0.5;
  if (colour !== TRUMP && rank > 10) value = rank - 9.5;
  return { colour, rank, value, oudler };
}

const isExcuse = (card) => card.colour === TRUMP && card.rank === 0;

/** Card.is_better_than: whether `card` would beat `other` played before it. */
function beats(card, other) {
  if (card.rank === 0) return false;
  if (other.rank === 0) return true;
  if (card.colour === other.colour) return card.rank > other.rank;
  return card.colour === TRUMP;
}

/** Hand.vala's card_sorter_value, with card_sorter for equal values. */
export function byValue(a, b) {
  if (a.value !== b.value) return a.value - b.value;
  if (a.rank === 0) return 1;
  if (b.rank === 0) return -1;
  if (a.colour !== b.colour) return a.colour - b.colour;
  return a.rank - b.rank;
}

/** Hand.is_card_playable. `table` holds the cards of the trick by seat, null when not yet played. */
function isPlayable(hand, card, beginner, table) {
  let first = table[beginner];
  if (isExcuse(card)) return true;
  if (first && isExcuse(first)) first = table[(beginner + 1) % 4];
  // Also the answer of the compiled original, which reads a missing card before testing for it.
  if (!first) return true;
  if (first.colour === card.colour && first.colour !== TRUMP) return true;
  if (first.colour !== card.colour && hand.some((c) => c.colour === first.colour && !isExcuse(c))) return false;
  let best = first;
  for (let i = 0; i < 4; i++) {
    const played = table[(beginner + i) % 4];
    if (!played) break;
    if (beats(played, best)) best = played;
  }
  if (beats(card, best)) return true;
  if (hand.some((c) => beats(c, best))) return false;
  if (card.colour === TRUMP) return true;
  return !hand.some((c) => c.colour === TRUMP && c.rank !== 0);
}

/** play_low_card: the first of the cheapest cards, in the order of the list. */
function lowest(cards) {
  let selected = null;
  let min = 10;
  for (const card of cards) {
    if (card.value < min) {
      selected = card;
      min = card.value;
    }
  }
  return selected;
}

/** play_high_card: the first of the dearest cards, among those `allowed`. */
function highest(cards, allowed = () => true) {
  let selected = null;
  let max = 0;
  for (const card of cards) {
    if (allowed(card) && card.value > max) {
      selected = card;
      max = card.value;
    }
  }
  return selected;
}

function winnerSoFar(beginner, table) {
  let winner = beginner;
  for (let i = 0; i < 4; i++) {
    const seat = (beginner + i) % 4;
    if (table[seat] && beats(table[seat], table[winner])) winner = seat;
  }
  return winner;
}

export class ComputerPlayer {
  constructor() {
    this.seat = 0;
    this.taker = 0;
    this.hand = []; // in the order the original keeps it: as dealt, or sorted by value after the dog
    this.planned = null; // the card to lead next, after a King with its Queen
  }

  /** select_bid: 0 passes, 1 to 4 are prise, garde, garde sans, garde contre. */
  selectBid(max) {
    let value = 0;
    let oudlers = 0;
    let trumps = 0;
    for (const card of this.hand) {
      value += card.value;
      if (card.colour === TRUMP) {
        trumps += 1;
        if (card.oudler) oudlers += 1;
      }
    }
    value = 10 * oudlers + 3 * trumps + value;
    let preferred = 0;
    if (value > 110) preferred = 4;
    else if (value > 95) preferred = 3;
    else if (value > 80) preferred = 2;
    else if (value > 60) preferred = 1;
    return preferred > max ? preferred : 0;
  }

  /**
   * receive_dog, for the taker: takes the six cards and returns six to set aside, emptying the
   * shortest suit first. With fewer than six cards that are neither trumps nor Kings the original
   * never comes out of its loop; this returns what it has found, and the referee completes it.
   */
  receiveDog(dog) {
    this.hand.push(...dog);
    this.hand.sort(byValue);
    const aside = [];
    let remaining = 6;
    while (remaining > 0) {
      const counts = [0, 0, 0, 0];
      for (const card of this.hand) {
        if (card.rank !== KING && card.colour !== TRUMP) counts[card.colour] += 1;
      }
      let suit = 0;
      let fewest = 91;
      for (let colour = 0; colour < 4; colour++) {
        if (counts[colour] !== 0 && counts[colour] < fewest) {
          suit = colour;
          fewest = counts[colour];
        }
      }
      if (fewest === 91) break;
      const taken = [];
      for (const card of this.hand) {
        if (card.colour === suit && card.rank !== KING) {
          aside.push(card);
          taken.push(card);
          remaining--;
          if (remaining === 0) break;
        }
      }
      this.hand = this.hand.filter((card) => !taken.includes(card));
    }
    return aside;
  }

  /** select_card. `table` holds the cards of the trick by seat; `beginner` led it. */
  selectCard(beginner, table) {
    let card = this.#tryExcuse(beginner, table);
    if (!card) card = this.taker === this.seat ? this.#attack(beginner, table) : this.#defend(beginner, table);
    const at = this.hand.indexOf(card);
    if (at >= 0) this.hand.splice(at, 1);
    return card;
  }

  #playable(beginner, table) {
    return this.hand.filter((card) => isPlayable(this.hand, card, beginner, table));
  }

  /** The Excuse on a trick led with a trump, while only trumps other than the 1 are on the table. */
  #tryExcuse(beginner, table) {
    if (!table[beginner] || table[beginner].colour !== TRUMP) return null;
    if (table.some((card) => card && (card.colour !== TRUMP || card.rank === 1))) return null;
    return this.hand.find(isExcuse) ?? null;
  }

  #attack(beginner, table) {
    return beginner === this.seat ? this.#open() : this.#follow(beginner, table);
  }

  #queenUnder(king) {
    for (const card of this.hand) {
      if (card.colour === king.colour && card.rank === king.rank - 1) this.planned = card;
    }
  }

  #open() {
    if (this.planned) {
      const card = this.planned;
      this.planned = null;
      this.#queenUnder(card);
      return card;
    }
    const king = this.hand.find((card) => card.rank === KING);
    if (king) {
      this.#queenUnder(king);
      return king;
    }
    return lowest(this.hand);
  }

  #follow(beginner, table) {
    this.planned = null;
    let selected = null;
    const possible = this.#playable(beginner, table);
    if (table.filter((card) => !card).length === 1) selected = this.#highIfWins(beginner, table, possible);
    for (const card of possible) {
      if (card.rank === KING && card.colour !== TRUMP) selected = card;
    }
    return selected ?? lowest(possible);
  }

  #defend(beginner, table) {
    const possible = this.#playable(beginner, table);
    if (table[this.taker] && winnerSoFar(beginner, table) !== this.taker) return highest(possible);
    let selected = null;
    if (table[this.taker]) selected = this.#highIfWins(beginner, table, possible);
    return selected ?? lowest(possible);
  }

  #highIfWins(beginner, table, possible) {
    const opponent = this.taker === this.seat ? winnerSoFar(beginner, table) : this.taker;
    return highest(possible, (card) => beats(card, table[opponent]));
  }
}
