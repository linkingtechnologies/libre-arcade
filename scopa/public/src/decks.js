// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
// The three decks of the original. The Italian ones call the suits coins, cups,
// swords and clubs, and have a knight where the French one has a queen.

export const DECKS = {
  milanese: { suits: "french", ext: "svg" },
  napoletano: { suits: "italian", ext: "webp" },
  siciliano: { suits: "italian", ext: "webp" },
};

export const DECK_NAMES = Object.keys(DECKS);

// Card 0 is the back, drawn as SVG in every deck.
export const cardSrc = (deck, card) => `assets/${deck}/${card}.${card ? DECKS[deck].ext : "svg"}`;
