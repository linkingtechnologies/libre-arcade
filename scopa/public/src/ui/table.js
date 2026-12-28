// SPDX-FileCopyrightText: 2011 Aldo Cumani
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
// Where cards sit and what is selected (updatedata, tablecardxid and the
// highestprimecd of scopa.inf). No DOM here.

import { primeScore, suit, value } from "../core/cards.js";

// Cards keep their place; a freed place is filled by the next new card.
export function updateSlots(slots, cards, size) {
  const next = slots.map((card) => (cards.includes(card) ? card : 0));
  while (next.length < size) next.push(0);
  for (const card of cards) {
    if (next.includes(card)) continue;
    const free = next.indexOf(0);
    if (free < 0) next.push(card);
    else next[free] = card;
  }
  return next;
}

// The table fills from the middle columns outwards, two rows.
export function tablePlace(slot) {
  const column = [2, 3, 4, 1, 5, 0][Math.floor(slot / 2)] ?? Math.floor(slot / 2);
  return { column: column + 1, row: (slot % 2) + 1 };
}

// Selecting the same card again steps through its possible captures.
export function select(selection, card, moves) {
  const choices = moves.filter((m) => m.card === card);
  if (!choices.length) return selection;
  const index = selection?.card === card ? (selection.index + 1) % choices.length : 0;
  return { card, index, move: choices[index] };
}

export function bestPrimeCards(pile) {
  return [0, 1, 2, 3].map((wanted) => {
    let best = 0;
    for (const card of pile) {
      if (suit(card) === wanted && (!best || primeScore([card], true) > primeScore([best], true))) best = card;
    }
    return best;
  });
}

export const captureSum = (move) =>
  move.captured.length ? `${value(move.card)} = ${move.captured.map(value).join("+")}` : "";
