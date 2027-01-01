// SPDX-License-Identifier: GPL-3.0-or-later
//
// Builds LTris's cpu.c from reference/ltris/ and compares its scores and its
// choice with the port's.
//
//   node tests/oracle/ltris.mjs            compare many boards
//   node tests/oracle/ltris.mjs --write    rewrite the test fixtures instead

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { cellsKey, movesOn, randomBoards, rows, STANDARD_PIECES } from "../ai_cases.mjs";
import { chooseLtrisMove, ltrisPlacements, ltrisScore } from "../../public/src/ai/ltris.js";
import { shapeKey } from "../../public/src/ai/common.js";
import { buildAndRun } from "./gcc.mjs";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const bowl = readFileSync(at("../../reference/ltris/bowl.c"), "latin1");
const from = bowl.indexOf("void bowl_init_block_masks()");
const maskSource = `extern Block_Mask block_masks[BLOCK_COUNT];\n${bowl.slice(from, bowl.indexOf("\n}", from) + 3)}`;

// The mask in each of LTris's ids, read from the same source, to know which is
// which of the game's pieces.
const cellsOfId = Array.from({ length: 7 }, (_, id) => {
  const found = [...maskSource.matchAll(new RegExp(`block_masks\\[${id}\\]\\.mask\\[0\\]\\[(\\d)\\]\\[(\\d)\\] = 1`, "g"))];
  return shapeKey(found.map((m) => [-Number(m[2]), Number(m[1])]));
});

const stub = `#include <stdio.h>
#include <stdlib.h>
#include <string.h>
enum { CS_DEFENSIVE = 0, CS_NORMAL, CS_AGGRESSIVE };
enum { BOWL_WIDTH = 10, BOWL_HEIGHT = 20, BLOCK_COUNT = 7 };
typedef struct { int rx, ry; int rstart; int blockid; int mask[4][4][4]; } Block_Mask;
typedef struct { int modern; } Config;
`;

const write = process.argv.includes("--write");
const boards = randomBoards(2001, write ? 100 : 3000);
const input = [];
const asked = [];
boards.forEach((grid, number) => {
  STANDARD_PIECES.forEach((shape, piece) => {
    const moves = movesOn(grid, shape);
    const id = cellsOfId.indexOf(shapeKey(moves[0].cells));
    // The first move keeps the spawn orientation, which mask 0 may not be.
    const theirs = id >= 0 ? id : cellsOfId.findIndex((key) => moves.some((m) => shapeKey(m.cells) === key));
    asked.push({ number, piece, grid, moves });
    input.push(`${theirs} ${rows(grid).reverse().join("")}`);
  });
});

const output = buildAndRun({
  copy: ["../../reference/ltris/cpu.c", "../../reference/ltris/cpu.h", "./ltris_oracle.c"].map(at),
  write: { "ltris.h": stub, "list.h": "", "masks.c": maskSource },
  build: ["-std=gnu99", "-O2", "-w", "-I.", "ltris_oracle.c"],
  input: `${input.join("\n")}\n`,
}).trim().split("\n").map((line) => JSON.parse(line));

const cases = [];
let differences = 0;
let scores = 0;
output.forEach(({ places, pick }, i) => {
  const { number, piece, grid, moves } = asked[i];
  const theirs = new Map(places.map(([x, rot, y, score]) => [`${x},${rot},${y}`, score]));
  for (const move of moves) {
    const value = ltrisScore(grid, move.cells);
    for (const { x, rot, y } of ltrisPlacements(move.cells)) {
      scores++;
      if (theirs.get(`${x},${rot},${y}`) !== value) differences++;
    }
  }
  const mine = chooseLtrisMove({ moves, grid });
  const [x, rot, y, score] = pick;
  const same = ltrisPlacements(mine.cells).some((p) => p.x === x && p.rot === rot && p.y === y);
  if (!same || mine.value !== score) differences++;
  cases.push([number, piece, cellsKey(mine.cells), score]);
});
if (write) {
  writeFileSync(at("../fixtures/ltris.json"), `${JSON.stringify({ boards: boards.map(rows), cases })}\n`);
}
console.log(`${boards.length} boards, ${cases.length} choices, ${scores} scores, ${differences} differences`);
if (differences) process.exitCode = 1;
