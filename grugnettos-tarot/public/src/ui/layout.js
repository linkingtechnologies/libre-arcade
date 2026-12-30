// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// How big the cards are and how the hand is laid out, from the space the table has.

export const CARD_RATIO = 1.8; // a French tarot card is about 61 x 112 mm

export function handLayout({ width, height, count, ratio = CARD_RATIO }) {
  const cw = Math.round(Math.min(92, Math.max(40, Math.min(height / 9.6, width / 5.4))));
  const ch = Math.round(cw * ratio);
  const available = width - 12;
  const narrowest = Math.max(24, cw * 0.5); // a card's corner has to stay visible
  const fit = Math.max(1, Math.floor((available - cw) / narrowest) + 1);
  const rows = Math.min(3, Math.max(1, Math.ceil(count / fit)));
  const perRow = Math.max(1, Math.ceil(count / rows));
  const step = perRow > 1 ? Math.min(cw * 0.9, (available - cw) / (perRow - 1)) : 0;
  const rowStep = Math.round(ch * 0.55);
  return { cw, ch, rows, perRow, step, rowStep, height: ch + (rows - 1) * rowStep };
}

/** Where card i of count goes, inside a box `width` wide. */
export function handPosition(layout, width, count, i) {
  const row = Math.floor(i / layout.perRow);
  const inRow = Math.min(layout.perRow, count - row * layout.perRow);
  const left = (width - (layout.cw + (inRow - 1) * layout.step)) / 2;
  return { x: left + (i % layout.perRow) * layout.step, y: row * layout.rowStep };
}

const DISPLAY = { X: 0, T: 1, S: 2, H: 3, C: 4, D: 5 };

/** The order in which a person likes to see a hand: Excuse, trumps, then suits, high first. */
export function forDisplay(cards) {
  const rank = (card) => Number(card.slice(1) || 0);
  return [...cards].sort((a, b) => DISPLAY[a[0]] - DISPLAY[b[0]] || rank(b) - rank(a));
}
