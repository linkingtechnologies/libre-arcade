// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The skill levels offered to the player, as in Grugnetto's Briscola: a level
// is a pool of programs and each game takes one of them, without saying which.
// The pools follow the tournaments in docs/lab-results.md.

export const LEVELS = [
  { id: "1", stars: "★☆☆☆☆", pool: ["perceptron", "shubert-1"] },
  { id: "2", stars: "★★☆☆☆", pool: ["shubert-2"] },
  { id: "3", stars: "★★★☆☆", pool: ["penteai-pattern", "penteai-threat"] },
  { id: "4", stars: "★★★★☆", pool: ["shubert-3", "shubert-4"] },
  { id: "5", stars: "★★★★★", pool: ["shubert-5", "shubert-6"] },
];

export const YEARS = { shubert: "1994-2001", perceptron: "2025", penteai: "2026" };

/** One program of the level; `random` is a number in [0, 1). */
export function pickEngine(levelId, random) {
  const { pool } = LEVELS.find((level) => level.id === levelId) ?? LEVELS[2];
  return pool[Math.floor(random * pool.length)];
}
