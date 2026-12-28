// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

// Plays matches with the JavaScript engine and writes down, in the harness's
// format, both what it was given (draws and choices) and what it did.

import { evaluateMove, chooseMove, solveEndgame } from "../../public/src/core/ai.js";
import { createMatch, HUMAN, legalMoves, nextRound, observe, play } from "../../public/src/core/game.js";

// mulberry32
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const move = (m) => [m.card, m.captured.length, ...m.captured];
const pile = (cards) => [cards.length, ...cards];
const dump = (s) => [
  "S", ...pile(s.table), ...pile(s.hands[0]), ...pile(s.hands[1]),
  ...pile(s.piles[0]), ...pile(s.piles[1]), ...s.scopas,
];

export function trace(seed, rounds) {
  const next = seeded(seed);
  const input = [];
  const output = [];
  const stats = { rounds: 0, matches: 0, ties: 0, heuristic: 0, endgame: 0, scopas: 0 };
  const random = (n) => {
    const draw = 1 + Math.floor(next() * n);
    input.push(draw);
    return draw;
  };

  let state = null;
  while (stats.rounds < rounds) {
    if (!state) {
      input.push(1, 2);
      state = createMatch(random);
      stats.matches++;
    } else {
      input.push(2);
      state = nextRound(state);
    }
    // Half of the matches against a mirror of the computer, half against noise.
    const mirror = stats.matches % 2 === 0;
    while (!state.result) {
      const seat = state.turn;
      const moves = legalMoves(state);
      let chosen;
      if (seat === HUMAN) {
        let index = Math.floor(next() * moves.length);
        if (mirror && next() < 0.8) {
          const pick = chooseMove(observe(state));
          index = moves.findIndex((m) => String(move(m)) === String(move(pick)));
        }
        output.push("H", moves.length, ...moves.flatMap(move));
        input.push(index);
        chosen = moves[index];
      } else {
        const seen = observe(state);
        output.push("C");
        if (seen.deckCount) {
          stats.heuristic++;
          output.push(moves.length, ...moves.flatMap((m) => [...move(m), evaluateMove(m, seen)]));
          chosen = chooseMove(seen);
          output.push("X", ...move(chosen));
        } else {
          stats.endgame++;
          const solved = solveEndgame(seen, seen.lastCapturer);
          chosen = chooseMove(seen);
          output.push("V", solved.score, "X", ...move(chosen));
        }
      }
      const lastOfDeal = state.hands[0].length + state.hands[1].length === 1;
      state = play(state, chosen);
      // The harness prints the position before the next three cards are dealt.
      output.push(...dump(lastOfDeal ? { ...state, hands: [[], []] } : state));
    }
    const [human, computer] = state.result.sides;
    output.push("R", human.points, state.totals[0], human.primiera);
    output.push(computer.points, state.totals[1], computer.primiera);
    stats.rounds++;
    stats.scopas += human.scopas + computer.scopas;
    if (state.result.winner === "tie") stats.ties++;
    else if (state.result.winner !== null) state = null;
  }
  input.push(0);
  output.push("END");
  return { input, output: output.map(String), stats };
}
