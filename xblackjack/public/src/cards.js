// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Card.h and Card.c of xblackjack 2.2: ranks, suits, the deck and its shuffle.

export const ACE = 0;
export const TWO = 1;
export const THREE = 2;
export const FOUR = 3;
export const FIVE = 4;
export const SIX = 5;
export const SEVEN = 6;
export const EIGHT = 7;
export const NINE = 8;
export const TEN = 9;
export const JACK = 10;
export const QUEEN = 11;
export const KING = 12;

export const CLUBS = 0;
export const DIAMONDS = 1;
export const HEARTS = 2;
export const SPADES = 3;

export const RANK_NAMES = ['Ace', 'Deuce', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack',
  'Queen', 'King'];

/** card point values, A to K */
export const VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 10, 10];
/** the high-low count of each rank, A to K */
export const COUNTS = [-1, 1, 1, 1, 1, 1, 0, 0, 0, -1, -1, -1, -1];

/**
 * The deck is an array of slots. A hand holds slot numbers, not cards, because
 * the original holds pointers into its array: what a hand shows is whatever is
 * in the slot.
 */
export class Deck {
  constructor(decks, rand) {
    this.rand = rand;
    this.total = 52 * decks;
    this.slots = Array.from({ length: this.total }, (_, i) => {
      const suit = i % 52 < 13 ? CLUBS : i % 52 < 26 ? DIAMONDS : i % 52 < 39 ? HEARTS : SPADES;
      return { index: i, name: (i % 52) - suit * 13, suit };
    });
    this.top = 0;
  }

  /** Shuffles the slots before `end`: each gets a rand() value, then they are sorted. */
  shuffle(end = this.total) {
    const part = this.slots.slice(0, end);
    for (const card of part) card.index = this.rand();
    part.sort((a, b) => a.index - b.index);
    part.forEach((card, i) => {
      card.index = i + 1;
      this.slots[i] = card;
    });
    this.top = 0;
  }

  /** The slot of the next card. */
  next() {
    return this.top++;
  }
}
