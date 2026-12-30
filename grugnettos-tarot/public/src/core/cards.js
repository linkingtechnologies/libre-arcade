// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The 78 cards of French tarot. A card is a short string: C7 (clubs), D11 (jack of diamonds),
// S12 (knight of spades), H14 (king of hearts), T21 (trump 21), X (the Excuse).

export const SUITS = ['C', 'D', 'S', 'H'];
export const JACK = 11;
export const KNIGHT = 12;
export const QUEEN = 13;
export const KING = 14;

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export const DECK = Object.freeze([
  ...SUITS.flatMap((suit) => range(1, KING).map((rank) => suit + rank)),
  'X',
  ...range(1, 21).map((rank) => 'T' + rank),
]);

export const suitOf = (card) => card[0];
export const rankOf = (card) => (card === 'X' ? 0 : Number(card.slice(1)));
export const isTrump = (card) => card[0] === 'T';
export const isOudler = (card) => card === 'X' || card === 'T1' || card === 'T21';
export const isKing = (card) => !isTrump(card) && rankOf(card) === KING;

export function pointsOf(card) {
  if (isOudler(card) || isKing(card)) return 4.5;
  if (isTrump(card)) return 0.5;
  return { [QUEEN]: 3.5, [KNIGHT]: 2.5, [JACK]: 1.5 }[rankOf(card)] ?? 0.5;
}

export const totalPoints = (cards) => cards.reduce((sum, card) => sum + pointsOf(card), 0);
export const oudlerCount = (cards) => cards.filter(isOudler).length;
