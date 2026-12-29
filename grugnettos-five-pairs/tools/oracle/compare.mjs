#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Asks the JavaScript port and the C oracle the same questions, in two steps,
// so that the oracle can run anywhere (long pipes into wsl.exe stall):
//   node compare.mjs write queries.txt [--count N] [--from N] [--levels 1,2,3]
//   ./oracle < queries.txt > answers.txt        (built by build.sh)
//   node compare.mjs check answers.txt [same options] [--record fixtures.json]
// run.sh does the three steps.

import { readFileSync, writeFileSync } from "node:fs";
import { Game, createRnd, locName, xyLoc } from "../../public/src/shubert/board.js";
import { selectMove, lastSearch } from "../../public/src/shubert/search.js";
import { positions, answer } from "./positions.mjs";

const [step, path, ...args] = process.argv.slice(2);
if (!["write", "check"].includes(step) || !path) throw new Error("Usage: compare.mjs write|check <file> [options]");
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i < 0 ? fallback : args[i + 1];
};
const count = Number(option("--count", 200));
const from = Number(option("--from", 0));
const levels = option("--levels", "1,2,3,4").split(",").map(Number);
const tools = { Game, createRnd, selectMove, locName, xyLoc };

const queries = positions({ count, from, levels, ...tools });
let hangs = 0;
const mine = queries.map((q) => {
  const line = answer(q, tools);
  if (q.level === 0 || !lastSearch.originalHangs) return line;
  // Do not send the oracle a question it never answers.
  hangs++;
  q.level = 0;
  return answer(q, tools);
});

if (step === "write") {
  writeFileSync(path, queries.map((q) => `${q.seed} ${q.level} ${q.moves || "-"}`).join("\n") + "\n");
} else {
  const theirs = readFileSync(path, "utf8").trim().split("\n").map((line) => line.trim());
  let bad = 0;
  for (let i = 0; i < queries.length; i++) {
    if (mine[i] === theirs[i]) continue;
    if (++bad <= 5) {
      console.log("MISMATCH", JSON.stringify(queries[i]));
      console.log("  js:", mine[i].slice(362), "\n  c: ", theirs[i]?.slice(362));
    }
  }
  console.log(`${queries.length} queries, levels ${levels}, ${bad} mismatches, ${hangs} where the original hangs`);
  const record = option("--record");
  if (record) writeFileSync(record, JSON.stringify(queries.map((q, i) => ({ ...q, expected: theirs[i] }))) + "\n");
  process.exit(bad ? 1 : 0);
}
