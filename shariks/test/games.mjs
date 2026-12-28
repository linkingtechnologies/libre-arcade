// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

// The seeded games compared with the Java original.
export const GAMES = [1, 2, 3, 4].flatMap((players) =>
  [1, 2, 3, 4, 5].map((n) => ({
    seed: 1000 * players + n,
    placement: 77 * players + n,
    players,
    frames: 7200,
  })));
