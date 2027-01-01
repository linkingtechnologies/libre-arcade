// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { placementFeatures } from "../public/src/features.js";

// A board drawn top row first: "#" filled, "o" a cell of the piece just landed.
function measure(picture) {
  const rows = [...picture].reverse();
  const grid = rows.map((row) => [...row].map((c) => (c === "#" ? 1 : 0)));
  const cells = rows.flatMap((row, y) => [...row].flatMap((c, x) => (c === "o" ? [[y, x]] : [])));
  return placementFeatures(grid, cells);
}

// Values counted by hand.
const MIXED = [
  "....",
  "#...",
  "..#.",
  "#.o#",
];

test("landing height is the middle of the piece, counted from the bottom row", () => {
  assert.equal(measure(MIXED).features.landingHeight, 0);
  assert.equal(measure(["o...", "o...", "o...", "o..."]).features.landingHeight, 1.5);
  assert.equal(measure(["....", "oooo", "#.#.", "#.#."]).features.landingHeight, 2);
});

test("eroded piece cells are rows completed times piece cells lost with them", () => {
  assert.equal(measure(MIXED).features.erodedCells, 0);
  assert.equal(measure(["....", "##oo"]).features.erodedCells, 2);
  const two = measure(["...o", "###o", "###o"]);
  assert.equal(two.lines, 2);
  assert.equal(two.features.erodedCells, 4);
});

test("row transitions count the walls as filled, on empty rows too", () => {
  assert.equal(measure(MIXED).features.rowTransitions, 10);
});

test("column transitions count the floor as filled and the sky as empty", () => {
  assert.equal(measure(MIXED).features.columnTransitions, 6);
});

test("holes are empty cells with something above in the same column", () => {
  assert.equal(measure(MIXED).features.holes, 1);
  assert.equal(measure(["#.", "#.", "o."]).features.holes, 0);
  assert.equal(measure(["#.", "..", "o.", ".."]).features.holes, 2);
});

test("cumulative wells add 1, 2, 3 down a well, covered cells included", () => {
  assert.equal(measure(MIXED).features.cumulativeWells, 2);
  assert.equal(measure(["...", "#.#", "#.#", "o.#"]).features.cumulativeWells, 6);
  assert.equal(measure([".#.", "#.#", "o##"]).features.cumulativeWells, 3);
});

test("hole depth adds the filled cells above each hole", () => {
  assert.equal(measure(MIXED).features.holeDepth, 1);
  assert.equal(measure(["#.", "..", "o.", ".."]).features.holeDepth, 3);
});

test("rows with holes counts each row once", () => {
  assert.equal(measure(MIXED).features.rowsWithHoles, 1);
  assert.equal(measure(["o#.", "..."]).features.rowsWithHoles, 1);
  assert.equal(measure(["#.", "..", "o.", ".."]).features.rowsWithHoles, 2);
});

test("removed rows are gone before the board is measured", () => {
  const { lines, features } = measure(["##..", "oooo", "#.##"]);
  assert.equal(lines, 1);
  assert.equal(features.holes, 1);
  assert.equal(features.holeDepth, 1);
});

test("the features equal PyTetris's own on its placements", () => {
  const reference = JSON.parse(readFileSync(new URL("./fixtures/features.json", import.meta.url)));
  let compared = 0;
  const differences = [];
  for (const [number, board] of reference.cases.entries()) {
    const grid = Array.from({ length: reference.rows }, (_, y) =>
      Array.from({ length: reference.columns }, (__, x) => (board.rows[y]?.[x] === "#" ? 1 : 0)));
    for (const placement of board.placements) {
      const { lines, features } = placementFeatures(grid, placement.cells);
      const mine = reference.features.map((name) => features[name]);
      compared++;
      if (lines !== placement.lines || mine.some((value, i) => value !== placement.features[i])) {
        differences.push({ number, piece: board.piece, cells: placement.cells,
          lines: [lines, placement.lines], mine, pytetris: placement.features });
      }
    }
  }
  assert.ok(compared > 2000);
  assert.deepEqual(differences.slice(0, 3), [], `${differences.length} of ${compared} differ`);
});
