// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

import assert from "node:assert/strict";
import test from "node:test";
import { cardName, pickLanguage, STRINGS } from "../public/src/i18n.js";
import { bestPrimeCards, captureSum, select, tablePlace, updateSlots } from "../public/src/ui/table.js";

test("cards keep their place and new ones fill the gaps", () => {
  const first = updateSlots([], [5, 6, 7], 4);
  assert.deepEqual(first, [5, 6, 7, 0]);
  assert.deepEqual(updateSlots(first, [5, 7, 8, 9], 4), [5, 8, 7, 9]);
});

test("the twelve table places are all different and start in the middle", () => {
  const places = Array.from({ length: 12 }, (_, i) => tablePlace(i));
  assert.equal(new Set(places.map((p) => `${p.column},${p.row}`)).size, 12);
  assert.deepEqual(places.slice(0, 2), [{ column: 3, row: 1 }, { column: 3, row: 2 }]);
});

test("selecting a card again cycles through its captures", () => {
  const moves = [{ card: 10, captured: [3, 17] }, { card: 10, captured: [3, 1, 6] }];
  let selection = select(null, 10, moves);
  assert.equal(selection.index, 0);
  selection = select(selection, 10, moves);
  assert.deepEqual(selection.move, moves[1]);
  assert.equal(select(selection, 10, moves).index, 0);
  assert.equal(captureSum(moves[0]), "10 = 3+7");
});

test("the primiera cards are the best of each suit", () => {
  assert.deepEqual(bestPrimeCards([1, 6, 7, 15, 12, 31]), [7, 15, 0, 31]);
});

test("Italian and English have the same texts", () => {
  const shape = (s) => Object.entries(s).map(([k, v]) => [k, Array.isArray(v) ? v.length : typeof v]).sort();
  assert.deepEqual(shape(STRINGS.it), shape(STRINGS.en));
  for (const [key, value] of Object.entries(STRINGS.en)) {
    const slots = (s) => [...String(s).matchAll(/\{\w+\}/g)].map(String).sort();
    assert.deepEqual(slots(STRINGS.it[key]), slots(value), key);
  }
});

test("card names and language choice", () => {
  assert.equal(cardName(STRINGS.it, 17), "sette di quadri");
  assert.equal(cardName(STRINGS.en, 21), "ace of spades");
  assert.equal(cardName(STRINGS.it, 19, "italian"), "cavallo di denari");
  assert.equal(cardName(STRINGS.en, 31, "italian"), "ace of clubs");
  assert.equal(pickLanguage(null, ["it-IT"]), "it");
  assert.equal(pickLanguage("en", ["it-IT"]), "en");
  assert.equal(pickLanguage(null, ["de-DE"]), "en");
});
