// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The rules and the computer against games played by the original (test/fixtures, written by
// tools/oracle/oracle.c and cut short by tools/fixtures.mjs).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { parseRules } from '../public/src/rules.js';
import { replay } from '../tools/replay.mjs';
import { VARIANTS, facts, maxLevel, whitePlayer } from '../public/src/variants.js';

const load = (file) => parseRules(readFileSync(new URL(`../public/data/rules/${file}`, import.meta.url), 'utf8'));
const fixtures = readdirSync(new URL('fixtures', import.meta.url)).sort();

test('every rule file has games of the original to be checked against', () => {
  for (const { file } of VARIANTS) assert.ok(fixtures.some((name) => name.startsWith(`${file}-random`)), file);
  for (const { file } of VARIANTS) assert.ok(fixtures.some((name) => name.startsWith(`${file}-computer`)), file);
});

for (const { file } of VARIANTS) {
  test(`${file}: moves, captures, endings and the computer are the original's`, () => {
    const rules = load(file);
    let answers = 0;
    for (const name of fixtures.filter((entry) => entry.startsWith(`${file}-`))) {
      const text = gunzipSync(readFileSync(new URL(`fixtures/${name}`, import.meta.url))).toString();
      answers += replay(rules, text, name).answers;
    }
    assert.ok(answers > 0);
  });
}

test('the variants the page lists are the rule files of the original', () => {
  const shipped = readdirSync(new URL('../public/data/rules', import.meta.url)).sort();
  assert.deepEqual(VARIANTS.map((variant) => variant.file).sort(), shipped);
  for (const file of shipped) {
    assert.deepEqual(
      readFileSync(new URL(`../public/data/rules/${file}`, import.meta.url)),
      readFileSync(new URL(`../reference/hnefatafl/data/rules/${file}`, import.meta.url)), file);
  }
});

test('what the page says about a variant', () => {
  assert.deepEqual(facts(load('brandub')), { first: 'white', exit: 'corners', king: 'four', untouchable: false });
  assert.deepEqual(facts(load('recon_brandub')), { first: 'black', exit: 'corners', king: 'two', untouchable: false });
  assert.deepEqual(facts(load('recon_tablut')), { first: 'black', exit: 'edge', king: 'twoThrone', untouchable: false });
  assert.deepEqual(facts(load('tablut')), { first: 'white', exit: 'edge', king: 'four', untouchable: false });
  assert.deepEqual(facts(load('petteia')), { first: 'white', exit: null, king: null, untouchable: false });
  assert.equal(facts(load('latrunculi')).untouchable, true);
  assert.equal(whitePlayer(load('recon_gokstad')), 1);
  assert.equal(maxLevel(load('tablut')), 4);
  assert.equal(maxLevel(load('tawlbwrdd')), 3);
});
