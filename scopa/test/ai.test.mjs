// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

import assert from "node:assert/strict";
import test from "node:test";
import { chooseMove, evaluateMove, solveEndgame, unseenCards } from "../public/src/core/ai.js";

const observation = (fields) => ({
  hand: [], table: [], piles: { me: [], opponent: [] }, scopas: { me: 0, opponent: 0 },
  opponentHandCount: 3, deckCount: 30, isDealer: true, lastCapturer: "me", ...fields,
});

// The same positions were run through the original routines during M0
// (docs/evidence/oracle.txt).
const lay = { card: 23, captured: [] };
const base = { hand: [23, 11, 12], table: [2] };

test("a safe move is punished as if a scopa were certain (original quirk)", () => {
  const fivesGone = observation({ ...base, piles: { me: [5, 15, 25, 35], opponent: [] } });
  assert.equal(evaluateMove(lay, fivesGone), -101);
});

test("a risky move is punished in proportion to the odds", () => {
  const fivesUnseen = observation({ ...base, piles: { me: [6, 7, 8], opponent: [] } });
  assert.equal(evaluateMove(lay, fivesUnseen), -34);
});

test("in the heuristic phase the first of equal moves wins", () => {
  const seen = observation({ hand: [39], table: [9, 29] });
  assert.deepEqual(chooseMove(seen), { card: 39, captured: [9] });
});

test("in the endgame the last of equal moves wins", () => {
  const rest = Array.from({ length: 40 }, (_, i) => i + 1).filter((c) => ![9, 29, 39].includes(c));
  // Everything else already taken, the opponent holds nothing.
  const seen = observation({
    hand: [39], table: [9, 29], deckCount: 0, opponentHandCount: 0,
    piles: { me: rest.slice(0, 18), opponent: rest.slice(18) },
  });
  assert.deepEqual(solveEndgame(seen).move, { card: 39, captured: [29] });
});

test("unseen cards are those not in hand, table or piles", () => {
  const seen = observation({ hand: [1], table: [2], piles: { me: [3], opponent: [4] } });
  assert.equal(unseenCards(seen).length, 36);
});
