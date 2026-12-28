// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

import assert from "node:assert/strict";
import test from "node:test";
import { primeScore } from "../public/src/core/cards.js";
import { applyMove, movesForCard, scoreRound } from "../public/src/core/rules.js";
import { createMatch, HUMAN, legalMoves, nextRound, observe, play, shuffle } from "../public/src/core/game.js";

const position = (table) => ({
  table, hands: [[7], [17]], piles: [[], []], scopas: [0, 0], lastCapturer: 0,
});

test("a single card of equal value excludes every combination", () => {
  assert.deepEqual(movesForCard(7, [4, 13, 17]), [{ card: 7, captured: [17] }]);
});

test("combinations come shortest first, in table order", () => {
  assert.deepEqual(movesForCard(10, [3, 17, 1, 6]).map((m) => m.captured), [[3, 17], [3, 1, 6]]);
});

test("a card that captures nothing is laid down", () => {
  assert.deepEqual(movesForCard(2, [9]), [{ card: 2, captured: [] }]);
});

test("clearing the table is a scopa, except with the last card", () => {
  const move = { card: 7, captured: [4, 13] };
  assert.equal(applyMove(position([4, 13]), 0, move, 5).scopas[0], 1);
  assert.equal(applyMove(position([4, 13]), 0, move, 0).scopas[0], 0);
});

test("the cards left at the end go to whoever captured last", () => {
  const end = applyMove({ ...position([2]), lastCapturer: 1 }, 0, { card: 7, captured: [] }, 0);
  assert.deepEqual(end.piles[1], [2, 7]);
  assert.deepEqual(end.table, []);
});

test("primiera needs all four suits", () => {
  assert.equal(primeScore([7, 17, 27, 37]), 84);
  assert.equal(primeScore([7, 17, 27]), 0);
  assert.equal(primeScore([7, 17, 27], true), 63);
});

test("equal cards, coins and primiera give no point", () => {
  const sides = scoreRound([[1, 11, 21, 31], [2, 12, 22, 32]], [2, 0]);
  assert.deepEqual(sides.map((s) => s.points), [3, 0]);
});

test("the opening table never holds three kings", () => {
  // Draws of 1 leave the deck in order; this sequence brings three kings up.
  const draws = [10, 19, 28];
  let calls = 0;
  const deck = shuffle(() => draws[calls++] ?? 1);
  assert.equal(calls, 78, "one deck rejected, one accepted");
  assert.deepEqual(deck.slice(0, 4), [1, 2, 3, 4]);
});

test("matches run to the end with legal moves and all 40 cards", () => {
  for (let game = 0; game < 20; game++) {
    let state = createMatch();
    let rounds = 0;
    for (;;) {
      while (!state.result) {
        const all = [...state.deck, ...state.table, ...state.hands.flat(), ...state.piles.flat()];
        assert.equal(new Set(all).size, 40);
        assert.equal(all.length, 40);
        state = play(state, legalMoves(state)[0]);
      }
      const { winner } = state.result;
      if (winner !== null && winner !== "tie") break;
      assert.ok(++rounds < 100);
      state = nextRound(state);
    }
    assert.ok(Math.max(...state.totals) >= 11);
  }
});

test("an illegal move is refused and the other hand stays hidden", () => {
  const state = createMatch();
  assert.throws(() => play(state, { card: state.hands[1 - HUMAN][0], captured: [] }));
  const seen = observe(state, HUMAN);
  assert.equal(seen.opponentHandCount, 3);
  assert.equal("deck" in seen, false);
  assert.equal("hands" in seen, false);
});
