// SPDX-License-Identifier: GPL-3.0-or-later
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { Game, createRnd, parseLoc, locName, xyLoc } from "../public/src/shubert/board.js";
import { selectMove } from "../public/src/shubert/search.js";
import { chooseCell, evaluatePattern, evaluateThreat } from "../public/src/penteai/ai.js";
import { ENGINES, toPosition } from "../public/src/engines.js";
import { playMatch } from "../public/src/match.js";
import { LEVELS, pickEngine } from "../public/src/levels.js";
import { STRINGS } from "../public/src/i18n.js";
import { answer } from "../tools/oracle/positions.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const play = (names) => new Game(names.split(",").map(parseLoc));

test("Shubert: same positions, moves and random draws as the C program", () => {
  const cases = JSON.parse(read("fixtures/oracle.json"));
  assert.equal(cases.length, 300);
  for (const c of cases) {
    assert.equal(answer(c, { Game, createRnd, selectMove, locName, xyLoc }), c.expected, `seed ${c.seed} level ${c.level}`);
  }
});

test("Pente-AI: same moves and scores as the Python program", () => {
  const evaluators = { pattern: evaluatePattern, threat: evaluateThreat };
  for (const [i, q] of JSON.parse(read("fixtures/penteai.json")).entries()) {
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
    const scores = [1, 2].map((side) => evaluator(build(), side, q.last < 0 ? 180 : q.last, 0));
    assert.deepEqual([chooseCell(build(), { depth: q.depth, evaluator }), ...scores], q.expected, `case ${i}`);
  }
});

test("opening rule", () => {
  const game = new Game();
  assert.equal(game.isLegal(parseLoc("a1")), false);
  game.move(parseLoc("k10"));
  game.move(parseLoc("l10"));
  assert.equal(game.isLegal(parseLoc("k12")), false);
  assert.equal(game.isLegal(parseLoc("k13")), true);
});

test("a pair closed between two stones is captured; moving into one is safe", () => {
  const game = play("k10,l10,a1,m10,n10");
  assert.equal(game.captures[0], 1);
  assert.equal(game.grid[parseLoc("l10")], 0);
  const safe = play("k10,a1,n10,l10,a2,m10");
  assert.equal(safe.captures[0], 0);
  assert.equal(safe.grid[parseLoc("m10")], 5);
});

test("five in a row wins and undo takes it back", () => {
  const game = play("k10,a1,a19,b1,b19,c1,c19,d1,d19,e1");
  assert.equal(game.winner, 1);
  game.undo();
  assert.equal(game.winner, null);
});

test("every computer player finishes a game with legal moves", () => {
  for (const engine of ENGINES.filter((e) => e.id !== "shubert-6")) {
    const result = playMatch(engine.id, "shubert-2", 11);
    assert.ok(result.moves > 4, engine.id);
  }
});

test("every program belongs to exactly one level", () => {
  assert.deepEqual(LEVELS.flatMap((l) => l.pool).sort(), ENGINES.map((e) => e.id).sort());
  for (const { id, pool } of LEVELS) {
    assert.deepEqual([...new Set([0, 0.999].map((r) => pickEngine(id, r)))], [...new Set([pool[0], pool.at(-1)])]);
  }
  for (const language of Object.values(STRINGS)) assert.equal(language.levelNames.length, LEVELS.length);
});

test("both languages have the same strings", () => {
  assert.deepEqual(Object.keys(STRINGS.it).sort(), Object.keys(STRINGS.en).sort());
  for (const page of ["../public/index.html", "../public/lab.html"]) {
    for (const [, key] of read(page).matchAll(/data-t="(\w+)"/g)) assert.ok(STRINGS.it[key], `${page}: ${key}`);
  }
});

test("no remote dependency apart from the visit counter", () => {
  const root = new URL("../public/", import.meta.url);
  for (const file of readdirSync(root, { recursive: true })) {
    if (!/\.(html|js|css|svg)$/.test(file)) continue;
    const text = readFileSync(new URL(file.replaceAll("\\", "/"), root), "utf8")
      .replaceAll("https://grugnetto.goatcounter.com/count", "")
      .replaceAll("https://gc.zgo.at/count.js", "")
      .replaceAll("http://www.w3.org/2000/svg", "");
    assert.doesNotMatch(text, /https?:\/\//, file);
  }
});
