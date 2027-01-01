// SPDX-License-Identifier: GPL-3.0-or-later
//
// Builds Bastet's chooser from reference/bastet/ and compares its scores and its
// picks with the port's.
//
//   node tests/oracle/bastet.mjs            compare many boards
//   node tests/oracle/bastet.mjs --write    rewrite the test fixtures instead
//
// Needs g++ (in WSL on Windows). Boost and curses are stood in for.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildAndRun } from "./gcc.mjs";
import { generator, randomBoards, rows } from "../ai_cases.mjs";
import { bastetPick, bastetScores, bastetWell } from "../../public/src/ai/bastet.js";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const read = (folder, name) => readFileSync(at(`${folder}${name}`), "utf8");

const original = "../../reference/bastet/";
const files = {};
for (const name of readdirSync(at(original))) {
  if (/\.[ch]pp$/.test(name)) files[name] = read(original, name);
}
for (const name of ["boost/array.hpp", "boost/foreach.hpp", "boost/functional/hash.hpp",
  "boost/tr1/tr1/unordered_set", "curses.h"]) files[name] = read("./bastet_stubs/", name);
files["bastet_oracle.cpp"] = read("./", "bastet_oracle.cpp");

const write = process.argv.includes("--write");
// Stacks up to the hidden rows, so that some pieces no longer fit.
const boards = randomBoards(2004, write ? 100 : 3000, 21);
const next = generator(43);
const asked = boards.map((grid) => ({
  grid,
  draws: Array.from({ length: 8 }, () => next(100)),
}));

const output = buildAndRun({
  compiler: "g++",
  write: files,
  build: ["-O2", "-w", "-std=c++11", "-I.", "bastet_oracle.cpp", "BastetBlockChooser.cpp", "Well.cpp",
    "BlockPosition.cpp", "Block.cpp", "BlockChooser.cpp"],
  input: asked.map(({ grid, draws }) => `${Array.from({ length: 22 }, (_, i) =>
    (grid[21 - i] ? grid[21 - i].map((c) => (c ? "#" : ".")).join("") : "..........")).join("")} ${draws.join(" ")}\n`).join(""),
});
const answers = output.trim().split(/\r?\n/);

let differences = 0;
const cases = asked.map(({ grid, draws }, number) => {
  const scores = bastetScores(bastetWell(grid));
  let used = 0;
  const mine = `${scores.join(" ")} | ${bastetPick(scores, () => draws[used++])}`;
  if (mine !== answers[number]) differences++;
  return [number, draws, answers[number]];
});
if (write) {
  writeFileSync(at("../fixtures/bastet.json"), `${JSON.stringify({ boards: boards.map(rows), cases })}\n`);
}
console.log(`${boards.length} boards, ${boards.length * 7} scores, ${differences} differences`);
if (differences) process.exitCode = 1;
