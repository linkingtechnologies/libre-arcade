// SPDX-FileCopyrightText: 2011 Aldo Cumani
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
// Ported from shuffle/deal/Hand/Game in scopa.inf (see specs/port-map.md).

import { value, WINNING_SCORE } from "./cards.js";
import { allMoves, applyMove, scoreRound } from "./rules.js";

export const HUMAN = 0;
export const COMPUTER = 1;

// Z-machine random(n): 1..n.
export const defaultRandom = (n) => 1 + Math.floor(Math.random() * n);

// shuffle + deal: reshuffles while three or more kings would open the table.
export function shuffle(random = defaultRandom) {
  for (;;) {
    const deck = Array.from({ length: 40 }, (_, i) => i + 1);
    for (let i = 0; i < 39; i++) {
      const k = random(40 - i) - 1;
      [deck[i], deck[i + k]] = [deck[i + k], deck[i]];
    }
    if (deck.slice(0, 4).filter((c) => value(c) === 10).length <= 2) return deck;
  }
}

export function createMatch(random = defaultRandom) {
  return startRound({ random, totals: [0, 0], leader: HUMAN, lastCapturer: HUMAN });
}

export function startRound(match) {
  const deck = shuffle(match.random);
  const state = {
    ...match,
    table: deck.slice(0, 4),
    deck: deck.slice(4),
    hands: [[], []],
    piles: [[], []],
    scopas: [0, 0],
    turn: match.leader,
    movesRemaining: 36,
    result: null,
  };
  return dealHands(state);
}

// deal33: the human's three cards always come off the deck first.
function dealHands(state) {
  return {
    ...state,
    hands: [state.deck.slice(0, 3), state.deck.slice(3, 6)],
    deck: state.deck.slice(6),
  };
}

export const legalMoves = (state) =>
  state.result ? [] : allMoves(state.hands[state.turn], state.table);

export function play(state, move) {
  const same = (m) => m.card === move.card && String(m.captured) === String(move.captured);
  if (!legalMoves(state).some(same)) throw new Error("illegal move");
  const movesRemaining = state.movesRemaining - 1;
  const position = applyMove(state, state.turn, move, movesRemaining);
  let next = { ...state, ...position, movesRemaining, turn: 1 - state.turn };
  if (!next.hands[0].length && !next.hands[1].length) {
    next = next.deck.length ? dealHands(next) : finishRound(next);
  }
  return next;
}

function finishRound(state) {
  const sides = scoreRound(state.piles, state.scopas);
  const totals = [state.totals[0] + sides[0].points, state.totals[1] + sides[1].points];
  let winner = null;
  if (totals.some((t) => t >= WINNING_SCORE)) {
    // "tie": the original asks whether to go on.
    winner = totals[0] === totals[1] ? "tie" : totals[0] > totals[1] ? HUMAN : COMPUTER;
  }
  return { ...state, totals, result: { sides, winner } };
}

export function nextRound(state) {
  if (!state.result) throw new Error("round not finished");
  if (state.result.winner !== null && state.result.winner !== "tie") {
    throw new Error("match over");
  }
  return startRound({
    random: state.random,
    totals: state.totals,
    leader: 1 - state.leader,
    lastCapturer: state.lastCapturer,
  });
}

// What a player in `seat` may know: never the other hand or the deck order.
export function observe(state, seat = state.turn) {
  const other = 1 - seat;
  return {
    hand: [...state.hands[seat]],
    table: [...state.table],
    piles: { me: [...state.piles[seat]], opponent: [...state.piles[other]] },
    scopas: { me: state.scopas[seat], opponent: state.scopas[other] },
    opponentHandCount: state.hands[other].length,
    deckCount: state.deck.length,
    isDealer: state.leader !== seat,
    lastCapturer: state.lastCapturer === seat ? "me" : "opponent",
  };
}
