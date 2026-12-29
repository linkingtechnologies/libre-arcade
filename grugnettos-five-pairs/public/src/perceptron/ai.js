// SPDX-FileCopyrightText: 2025-2026 Rick Rutt
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: MIT
//
// Port of the move choice of Perceptron Pente (src/code.pas: MoveForPlayer and
// ComputeMatchScore). Only the choice is ported, not the learning: one trained
// player is played as saved. The original board is 9x9; here the same patterns
// are matched on 19x19.

import { isEmpty, xyLoc } from "../shubert/board.js";
import population from "./population.js";

const MIRRORS = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
const NOISE_RATE = 0.1;

function matchScore(grid, x, y, own, cells) {
  let score = 0;
  for (const [mx, my] of MIRRORS) {
    for (let i = 0; i < cells.length; i += 4) {
      const col = x + cells[i] * mx;
      const row = y + cells[i + 1] * my;
      if (col < 0 || col > 18 || row < 0 || row > 18) continue;
      const v = grid[xyLoc(col, row)];
      const kind = cells[i + 2];
      const stone = v >= 6 ? v - 2 : v;
      if (kind === 1 ? isEmpty(v) : kind === 2 ? stone === own : !isEmpty(v) && stone !== own) score += cells[i + 3];
    }
  }
  return score;
}

export function choose(game, rnd, isLegal) {
  const random = () => rnd.int32() / 0x80000000;
  const own = 4 + game.player;
  let best = null;
  let bestScore = -Infinity;
  for (let x = 0; x < 19; x++) {
    for (let y = 0; y < 19; y++) {
      const loc = xyLoc(x, y);
      if (!isLegal(loc)) continue;
      let score = 0;
      for (const [weight, cells] of population) {
        score += matchScore(game.grid, x, y, own, cells) * (weight + random() * NOISE_RATE);
      }
      if (best === null || score > bestScore || (score === bestScore && random() < 0.5)) {
        best = loc;
        bestScore = score;
      }
    }
  }
  return best;
}
