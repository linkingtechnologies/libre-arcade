// SPDX-FileCopyrightText: 2011 Aldo Cumani
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
// Ported from scopa.inf (see specs/port-map.md).

import { countCoins, primeScore, SETTEBELLO, value } from "./cards.js";

// next_combination: k-subsets of 0..n-1 in lexicographic order.
function* combinations(n, k) {
  const pick = Array.from({ length: k }, (_, i) => i);
  for (;;) {
    yield pick;
    let i = k - 1;
    while (i >= 0 && pick[i] >= n - k + i) i--;
    if (i < 0) return;
    pick[i]++;
    for (let j = i + 1; j < k; j++) pick[j] = pick[j - 1] + 1;
  }
}

// generate_moves. The order of the result decides the AI's tie-breaks.
export function movesForCard(card, table) {
  const singles = table.filter((c) => value(c) === value(card));
  if (singles.length) return singles.map((c) => ({ card, captured: [c] }));
  const moves = [];
  for (let k = 2; k <= table.length; k++) {
    for (const pick of combinations(table.length, k)) {
      const captured = pick.map((i) => table[i]);
      if (captured.reduce((s, c) => s + value(c), 0) === value(card)) {
        moves.push({ card, captured });
      }
    }
  }
  return moves.length ? moves : [{ card, captured: [] }];
}

export const allMoves = (hand, table) => hand.flatMap((card) => movesForCard(card, table));

// makemove. `position` holds table, hands[2], piles[2], scopas[2] and
// lastCapturer; `movesRemaining` counts the plays still to come in this round.
// It returns a new position and leaves the argument untouched.
export function applyMove(position, seat, move, movesRemaining) {
  const { card, captured } = move;
  const hands = [position.hands[0], position.hands[1]];
  const piles = [position.piles[0], position.piles[1]];
  const scopas = [position.scopas[0], position.scopas[1]];
  let { table, lastCapturer } = position;
  let scopa = false;

  hands[seat] = hands[seat].filter((c) => c !== card);
  if (captured.length) {
    lastCapturer = seat;
    if (captured.length === table.length && movesRemaining) {
      piles[seat] = [card, ...piles[seat], ...captured];
      scopas[seat]++;
      scopa = true;
    } else {
      piles[seat] = [...piles[seat], card, ...captured];
    }
    table = table.filter((c) => !captured.includes(c));
  } else {
    table = [...table, card];
  }
  if (!movesRemaining) {
    piles[lastCapturer] = [...piles[lastCapturer], ...table];
    table = [];
  }
  return { table, hands, piles, scopas, lastCapturer, scopa };
}

// result() plus the primiera comparison done by Hand() and finalscore().
export function scoreRound(piles, scopas) {
  const sides = [0, 1].map((seat) => ({
    scopas: scopas[seat],
    cards: piles[seat].length,
    coins: countCoins(piles[seat]),
    settebello: piles[seat].includes(SETTEBELLO) ? 1 : 0,
    primiera: primeScore(piles[seat]),
  }));
  for (const [seat, side] of sides.entries()) {
    const other = sides[1 - seat];
    side.points =
      side.scopas +
      (side.cards > 20 ? 1 : 0) +
      (side.coins > 5 ? 1 : 0) +
      side.settebello +
      (side.primiera > other.primiera ? 1 : 0);
  }
  return sides;
}
