// SPDX-FileCopyrightText: 2011 Aldo Cumani
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Faithful port of Aldo Cumani's computer player (scopa.inf). Its oddities are
// part of it and are reproduced on purpose: see docs/ORIGINAL-AI-ANALYSIS.md
// before "fixing" anything here.
//
// The player only sees an observation:
//   hand, table          card arrays, in the engine's order (it breaks ties)
//   piles   {me, opponent}
//   scopas  {me, opponent}
//   opponentHandCount    number of cards the opponent holds
//   deckCount            cards still to be dealt
//   isDealer             true when the opponent leads this round

import { countCoins, primeScore, SETTEBELLO, suit, COINS, sumValues, value } from "./cards.js";
import { allMoves, applyMove, scoreRound } from "./rules.js";

// The Z-machine computes in signed 16 bits and truncates divisions.
const int16 = (n) => (n << 16) >> 16;
const div = (a, b) => int16(Math.trunc(a / b));

export function unseenCards({ hand, table, piles }) {
  const seen = new Set([...hand, ...table, ...piles.me, ...piles.opponent]);
  const unseen = [];
  for (let card = 1; card <= 40; card++) if (!seen.has(card)) unseen.push(card);
  return unseen;
}

// Percentage chance that the opponent holds no card of value `target`.
// As in the original, it stays 0 when no unseen card has that value.
function safetyOdds(observation, target) {
  const unseen = unseenCards(observation);
  const matching = unseen.filter((c) => value(c) === target).length;
  if (!matching) return 0;
  const total = unseen.length;
  const held = observation.opponentHandCount;
  if (total - matching < held) return 0;
  let num = 1;
  let den = 1;
  for (let i = 0; i < held; i++) {
    num = int16(num * (total - matching - i));
    den = int16(den * (total - i));
  }
  let k = 1;
  while (div(num, k) > 327) k++;
  num = div(num, k);
  den = div(den, k);
  return div(int16(100 * num), den);
}

export function evaluateMove(move, observation) {
  const { card, captured } = move;
  const { table, piles, isDealer } = observation;
  const taken = captured.length;
  const scopa = taken > 0 && taken === table.length;
  let score = scopa ? 100 : 0;

  if (taken && (card === SETTEBELLO || captured.includes(SETTEBELLO))) score += 100;
  else if (card === SETTEBELLO) score -= 50;

  if (taken) {
    // "Spariglio". The original never updates its parity table after a real
    // move, so only the values inside this capture count.
    const odd = new Set();
    for (const c of [card, ...captured]) {
      if (!odd.delete(value(c))) odd.add(value(c));
    }
    score += 6 * (isDealer ? -odd.size : odd.size);
  }

  const playsCoin = suit(card) === COINS ? 1 : 0;
  const coins = countCoins(captured) + playsCoin;
  if (coins) {
    const own = countCoins(piles.me);
    if (own < 6) {
      if (!taken) score -= 3 * playsCoin;
      else if (own + coins > 5) score += own < 5 ? 100 : 50;
      else if (own + coins === 5) score += 50;
      else score += 5 * coins;
    }
  }

  const pile = piles.me.length;
  const gain = taken + 1;
  if (pile < 21) {
    if (!taken) score -= 1;
    else if (pile + gain > 20) score += pile < 20 ? 100 : 50;
    else if (pile + gain === 20) score += 50;
    else score += 4 * gain;
  }

  if (taken) {
    score += primeScore([...piles.me, card, ...captured], true) - primeScore(piles.me, true);
  }

  if (!scopa) {
    const left = taken ? sumValues(table) - sumValues(captured) : sumValues(table) + value(card);
    if (left <= 10) score -= 100 - safetyOdds(observation, left);
  }
  return score;
}

// choosebestmove: the first move with the highest score wins.
function greedyMove(moves, observation) {
  let best = -32000;
  let chosen;
  for (const move of moves) {
    const score = evaluateMove(move, observation);
    if (score > best) {
      best = score;
      chosen = move;
    }
  }
  return chosen;
}

// evaltree: negamax on the point difference of this round only.
function search(position, seat, movesRemaining) {
  if (movesRemaining < 0) {
    const sides = scoreRound(position.piles, position.scopas);
    return sides[seat].points - sides[1 - seat].points;
  }
  let best = -32000;
  for (const move of allMoves(position.hands[seat], position.table)) {
    const next = applyMove(position, seat, move, movesRemaining);
    best = Math.max(best, -search(next, 1 - seat, movesRemaining - 1));
  }
  return best;
}

// With the deck empty the opponent's hand is whatever has not been seen, so the
// rest of the round is solved exactly. Among equal moves the last one wins.
export function solveEndgame(observation, lastCapturer = "me") {
  const opponent = unseenCards(observation);
  const position = {
    table: observation.table,
    hands: [observation.hand, opponent],
    piles: [observation.piles.me, observation.piles.opponent],
    scopas: [observation.scopas.me, observation.scopas.opponent],
    lastCapturer: lastCapturer === "me" ? 0 : 1,
  };
  const movesRemaining = observation.hand.length + opponent.length - 1;
  const moves = allMoves(observation.hand, observation.table);
  let best = -32000;
  let chosen;
  for (let i = moves.length - 1; i >= 0; i--) {
    const next = applyMove(position, 0, moves[i], movesRemaining);
    const score = -search(next, 1, movesRemaining - 1);
    if (score > best) {
      best = score;
      chosen = moves[i];
    }
  }
  return { move: chosen, score: best };
}

export function chooseMove(observation) {
  if (observation.deckCount === 0) {
    return solveEndgame(observation, observation.lastCapturer).move;
  }
  return greedyMove(allMoves(observation.hand, observation.table), observation);
}
