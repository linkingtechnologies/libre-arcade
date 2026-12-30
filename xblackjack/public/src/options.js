// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * The original's X resources (and its seed, the time) as URL parameters:
 * ?bankroll=200&decks=1&betUnit=1&adjustBetUnit=true&seed=188
 */
export function options(search, now = Date.now()) {
  const query = new URLSearchParams(search);
  const number = (name, fallback, min, max) => {
    const value = Number(query.get(name) ?? fallback);
    return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
  };
  return {
    seed: number('seed', Math.floor(now / 1000), 0, 4294967295),
    bankroll: number('bankroll', 200, 1, 1000000),
    decks: number('decks', 1, 1, 8),
    betUnit: number('betUnit', 1, 1, 1000000),
    adjustBetUnit: ['true', '1'].includes(query.get('adjustBetUnit')),
  };
}
