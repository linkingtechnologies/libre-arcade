#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Compares the Pente-AI port with the Python original (needs Python 3).
// Usage: node penteai_compare.mjs [--count N] [--depth D] [--record file]

import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Game, createRnd, locName, xyLoc } from "../../public/src/shubert/board.js";
import { selectMove } from "../../public/src/shubert/search.js";
import { toPosition } from "../../public/src/engines.js";
import { chooseCell, evaluatePattern, evaluateThreat } from "../../public/src/penteai/ai.js";
import { positions } from "./positions.mjs";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i < 0 ? fallback : args[i + 1];
};
const count = Number(option("--count", 40));
const depth = Number(option("--depth", 2));
const evaluators = { pattern: evaluatePattern, threat: evaluateThreat };

const queries = positions({ count, from: 500, levels: [0], Game, createRnd, xyLoc, selectMove, locName }).map((q, i) => {
  const game = new Game();
  for (const name of q.moves ? q.moves.split(",") : []) {
    game.move(xyLoc("abcdefghjklmnopqrst".indexOf(name[0]), Number(name.slice(1)) - 1));
  }
  const p = toPosition(game);
  return { board: [...p.board], captures: p.captures.slice(1), current: p.current, last: p.last, evaluator: i % 2 ? "threat" : "pattern", depth };
});

const started = Date.now();
const mine = queries.map((q) => {
  const build = () => {
    const p = toPosition(new Game());
    p.board.set(q.board);
    p.stones = q.board.filter(Boolean).length;
    p.captures = [0, ...q.captures];
    p.current = q.current;
    p.last = q.last;
    return p;
  };
  const evaluator = evaluators[q.evaluator];
  const where = q.last < 0 ? 180 : q.last;
  const scores = [1, 2].map((side) => evaluator(build(), side, where, 0));
  return [chooseCell(build(), { depth: q.depth, evaluator }), ...scores];
});
console.log(`JS ${Date.now() - started} ms`);

const script = fileURLToPath(new URL("penteai_oracle.py", import.meta.url));
const run = spawnSync("python", ["-I", "-B", script], {
  input: queries.map((q) => JSON.stringify(q)).join("\n") + "\n", encoding: "utf8", maxBuffer: 1 << 26,
});
if (run.status !== 0) throw new Error(`oracle failed: ${run.status} ${run.stderr}`);
const theirs = run.stdout.trim().split("\n").map((line) => JSON.parse(line));
let bad = 0;
for (let i = 0; i < queries.length; i++) {
  if (JSON.stringify(mine[i]) === JSON.stringify(theirs[i])) continue;
  if (++bad <= 5) console.log("MISMATCH", i, queries[i].evaluator, "js", mine[i], "py", theirs[i]);
}
console.log(`${queries.length} positions, depth ${depth}, ${bad} mismatches`);
const record = option("--record");
if (record) writeFileSync(record, JSON.stringify(queries.map((q, i) => ({ ...q, expected: theirs[i] }))) + "\n");
process.exit(bad ? 1 : 0);
