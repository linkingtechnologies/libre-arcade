// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The computer players behind one interface: choose(game, rnd) returns a legal
// location for the player to move, under Shubert's rules.

import { isEmpty, xyLoc, locX, locY } from "./shubert/board.js";
import { selectMove } from "./shubert/search.js";
import * as perceptron from "./perceptron/ai.js";
import { Position, chooseCell, evaluatePattern, evaluateThreat } from "./penteai/ai.js";

export const SHUBERT_LEVELS = ["Simple", "Easy", "Med", "Hard", "Expert", "Master"];

/** A Pente-AI position holding what is on the board of `game`. */
export function toPosition(game) {
  const position = new Position();
  for (let y = 0; y < 19; y++) {
    for (let x = 0; x < 19; x++) {
      const v = game.grid[xyLoc(x, y)];
      if (isEmpty(v)) continue;
      position.board[y * 19 + x] = (v & 1) + 1;
      position.stones++;
    }
  }
  // It counts captured stones, the game counts pairs.
  position.captures = [0, game.captures[0] * 2, game.captures[1] * 2];
  position.current = game.player + 1;
  const last = game.moves.at(-1);
  position.last = last === undefined ? -1 : locY(last) * 19 + locX(last);
  return position;
}

/**
 * The two newer programs do not know the opening rule. The centre is forced on
 * the first move; if their second stone falls inside the central 5x5, it is
 * replaced by the legal point nearest to it.
 */
function withOpening(game, rnd, pick) {
  if (game.moves.length === 0) return xyLoc(9, 9);
  const loc = pick();
  if (loc !== null && game.isLegal(loc)) return loc;
  if (loc === null) return selectMove(game, 1, rnd);
  let best = null;
  let bestDistance = Infinity;
  for (let y = 0; y < 19; y++) {
    for (let x = 0; x < 19; x++) {
      const other = xyLoc(x, y);
      const distance = (x - locX(loc)) ** 2 + (y - locY(loc)) ** 2;
      if (distance < bestDistance && game.isLegal(other)) {
        best = other;
        bestDistance = distance;
      }
    }
  }
  return best;
}

const penteAi = (evaluator) => (game, rnd) =>
  withOpening(game, rnd, () => {
    const cell = chooseCell(toPosition(game), { evaluator });
    return cell === null ? null : xyLoc(cell % 19, Math.floor(cell / 19));
  });

export const ENGINES = [
  ...SHUBERT_LEVELS.map((name, i) => ({
    id: `shubert-${i + 1}`,
    label: `Shubert ${i + 1} · ${name}`,
    family: "shubert",
    choose: (game, rnd) => selectMove(game, i + 1, rnd),
  })),
  {
    id: "perceptron",
    label: "Perceptron Pente (Rick Rutt)",
    family: "perceptron",
    choose: (game, rnd) => withOpening(game, rnd, () => perceptron.choose(game, rnd, (loc) => game.isLegal(loc))),
  },
  { id: "penteai-pattern", label: "Pente-AI · pattern", family: "penteai", choose: penteAi(evaluatePattern) },
  { id: "penteai-threat", label: "Pente-AI · threat", family: "penteai", choose: penteAi(evaluateThreat) },
];

export const engineById = (id) => ENGINES.find((engine) => engine.id === id);
