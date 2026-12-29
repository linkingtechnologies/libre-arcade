// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
//
// One game between two computer players, shared by the lab page and the bench.

import { Game, createRnd } from "./shubert/board.js";
import { engineById } from "./engines.js";

export function playMatch(firstId, secondId, seed) {
  const game = new Game();
  const engines = [engineById(firstId), engineById(secondId)];
  const rnd = createRnd(seed);
  const time = [0, 0];
  const count = [0, 0];
  while (game.winner === null && !game.isDraw) {
    const side = game.player;
    const started = performance.now();
    const loc = engines[side].choose(game, rnd);
    time[side] += performance.now() - started;
    count[side]++;
    if (loc === null || !game.isLegal(loc)) throw new Error(`${engines[side].id}: illegal move ${loc}`);
    game.move(loc);
  }
  return {
    winner: game.winner,
    byCaptures: game.winner !== null && game.captures[game.winner] >= 5,
    moves: game.moves.length,
    msPerMove: [time[0] / count[0], time[1] / count[1]],
  };
}
