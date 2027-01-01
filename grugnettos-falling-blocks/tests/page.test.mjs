// SPDX-License-Identifier: GPL-3.0-or-later

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { LANGUAGES, WORDS } from "../public/src/i18n.js";
import { LEVELS, NetrisMatch, SPEEDS } from "../public/src/match.js";
import { composeBoards } from "../public/src/screen.js";
import { fakeClock } from "./replay.mjs";

const file = (name) => new URL(`../public/${name}`, import.meta.url);
const page = readFileSync(file("index.html"), "utf8");

test("both languages have the same words", () => {
  assert.deepEqual(Object.keys(WORDS.it), Object.keys(WORDS.en));
  for (const language of LANGUAGES) {
    assert.equal(WORDS[language].levels.length, LEVELS.length);
    assert.equal(WORDS[language].speeds.length, SPEEDS.length);
  }
  assert.deepEqual(WORDS.en.levels, LEVELS.map(({ name }) => name));
  assert.deepEqual(WORDS.en.speeds, SPEEDS.map(({ name }) => name));
});

test("every word the page asks for is there", () => {
  const asked = [...page.matchAll(/data-say="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(asked.length > 10);
  for (const key of asked) assert.equal(typeof WORDS.en[key], "string", key);
});

test("the help is in both languages and ends with who ported it, the credits are there", () => {
  for (const language of LANGUAGES) assert.match(page, new RegExp(`data-language="${language}"`));
  const credit = /<a href="https:\/\/github\.com\/linkingtechnologies\/libre-arcade" target="_blank" rel="noopener">Libre Arcade<\/a>\.<\/p>\s*<\/div>/g;
  assert.equal(page.match(credit).length, LANGUAGES.length);
  for (const name of ["CREDITS.md", "LICENSE"]) assert.ok(existsSync(file(name)), name);
});

test("the page shows the boards of the original's screen and none of its texts", () => {
  const match = new NetrisMatch({ seed: 5, scheduler: fakeClock(), player: "bcts", step: 350000 });
  const whole = match.screen("10:00 AM").chars.map((row) => row.join(""));
  const shown = composeBoards(match.boards()).chars.map((row) => row.join(""));
  // Rows 2 to 23 and the first 45 columns of the terminal are the two boards.
  assert.deepEqual(shown, whole.slice(2).map((row) => row.slice(0, 45)));
  const named = composeBoards(match.boards(), ["YOU", "COMPUTER"]).chars.map((row) => row.join(""));
  assert.match(named[0], /^ +YOU +COMPUTER +$/);
  assert.deepEqual(named.slice(1), shown);
  assert.doesNotMatch(named.join(""), /localhost|Seed|Speed|robot|netris/i);
  assert.equal(composeBoards(match.boards().slice(0, 1)).chars[0].length, 22);
});
