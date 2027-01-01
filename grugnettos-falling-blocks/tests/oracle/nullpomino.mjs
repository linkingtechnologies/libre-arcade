// SPDX-License-Identifier: GPL-3.0-or-later
//
// Builds NullpoMino's Field, Piece and Block, and BasicAI's search cut out of
// BasicAI.java, from reference/nullpomino/, and compares the answers with the
// port's.
//
//   node tests/oracle/nullpomino.mjs            compare many boards
//   node tests/oracle/nullpomino.mjs --write    rewrite the test fixtures instead
//
// Needs a JDK.

import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBoards, rows, STANDARD_PIECES } from "../ai_cases.mjs";
import { nullpominoId, nullpominoThink } from "../../public/src/ai/nullpomino.js";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const work = mkdtempSync(join(tmpdir(), "netris-nullpo-"));
const run = (command, args) => {
  const result = spawnSync(command, args, { cwd: work, encoding: "utf8", maxBuffer: 1 << 30 });
  if (result.status !== 0) throw new Error(`${command} failed: ${result.stderr}${result.error ?? ""}`);
  return result.stdout;
};

const write = process.argv.includes("--write");
const boards = randomBoards(2010, write ? 100 : 3000);
const asked = [];
boards.forEach((grid, number) => STANDARD_PIECES.forEach((shape, piece) =>
  asked.push({ number, piece, grid, id: nullpominoId(shape) })));

let answers;
try {
  // The methods of the search, exactly as written, inside a small class.
  const ai = readFileSync(at("../../reference/nullpomino/BasicAI.java"), "utf8");
  const method = (start) => {
    const from = ai.indexOf(start);
    return ai.slice(from, ai.indexOf("\n\t}", from) + 3);
  };
  const search = ["public void thinkBestPosition", "public int thinkMain", "public int getMaxThinkDepth"].map(method).join("\n\n");
  writeFileSync(join(work, "Oracle.java"), readFileSync(at("./nullpo_main.java"), "utf8").replace("/*SEARCH*/", () => search));
  writeFileSync(join(work, "input.txt"), asked.map((a) => `${a.id} ${rows(a.grid).reverse().join("")}\n`).join(""));
  mkdirSync(join(work, "src"));
  for (const [folder, names] of [
    ["../../reference/nullpomino/component/", readdirSync(at("../../reference/nullpomino/component/"))],
    ["./nullpo_stubs/", readdirSync(at("./nullpo_stubs/"))],
  ]) for (const name of names) copyFileSync(at(folder + name), join(work, "src", name));
  const sources = readdirSync(join(work, "src")).map((name) => join("src", name));
  run("javac", ["--release", "8", "-encoding", "UTF-8", "-nowarn", "-d", "out", "Oracle.java", ...sources]);
  answers = run("java", ["-cp", "out", "Oracle", "input.txt"]).trim().split(/\r?\n/);
} finally {
  rmSync(work, { recursive: true, force: true });
}

let differences = 0;
const cases = asked.map(({ number, piece, grid, id }, i) => {
  const b = nullpominoThink(grid, id);
  const mine = [b.x, b.y, b.rt, b.xSub, b.ySub, b.rtSub, b.pts].join(" ");
  if (mine !== answers[i]) differences++;
  return [number, piece, answers[i]];
});
if (write) {
  writeFileSync(at("../fixtures/nullpomino.json"), `${JSON.stringify({ boards: boards.map(rows), cases })}\n`);
}
console.log(`${boards.length} boards, ${cases.length} choices, ${differences} differences`);
if (differences) process.exitCode = 1;
