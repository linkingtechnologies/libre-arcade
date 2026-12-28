// SPDX-FileCopyrightText: 2011 Aldo Cumani
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
// Ported from scopa.inf (see specs/port-map.md).

// A card is an integer 1..40: suit = (c-1)/10, value = (c-1)%10+1.
export const COINS = 1;
export const SETTEBELLO = 17;
export const WINNING_SCORE = 11;

export const value = (card) => ((card - 1) % 10) + 1;
export const suit = (card) => Math.floor((card - 1) / 10);
export const countCoins = (cards) => cards.filter((c) => suit(c) === COINS).length;
export const sumValues = (cards) => cards.reduce((sum, c) => sum + value(c), 0);

// Primiera value by card value 1..10.
const PRIME = [16, 12, 13, 14, 15, 18, 21, 10, 10, 10];

// primescore: best card of each suit. Without `force`, a missing suit gives 0.
export function primeScore(cards, force = false) {
  const best = [0, 0, 0, 0];
  for (const c of cards) {
    best[suit(c)] = Math.max(best[suit(c)], PRIME[value(c) - 1]);
  }
  if (!force && best.includes(0)) return 0;
  return best[0] + best[1] + best[2] + best[3];
}
