// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The page: the collection's rules, and our own additions to the original.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { words, result, LANGUAGES } from '../public/src/i18n.js';
import { ENGLISH, FRENCH } from '../public/src/rules.js';

const read = (path) => readFileSync(new URL(`../public/${path}`, import.meta.url), 'utf8');
const html = read('index.html');

test('the line that says who won appears only when all 48 seeds are taken', () => {
  assert.equal(result('en', 20, 27), '');
  assert.equal(result('en', 30, 18), 'You win: 30 seeds to 18.');
  assert.equal(result('it', 18, 30), 'Ho vinto: 30 semi a 18.');
  assert.equal(result('en', 24, 24), 'A draw: 24 seeds each.');
});

test('both languages have the same words', () => {
  const [first, ...others] = LANGUAGES.map((language) => Object.keys(words(language)).sort());
  for (const keys of others) assert.deepEqual(keys, first);
  for (const language of LANGUAGES) assert.equal(Object.keys(words(language).levels).length, 6);
  for (const [, key] of html.matchAll(/data-say="(\w+)"/g)) assert.equal(typeof words('it')[key], 'string', key);
});

test('both rules windows are the original\'s', () => {
  assert.match(ENGLISH, /^AWELE is an african game also known as SUNGO\./);
  assert.match(ENGLISH, /This soft doesn't detect the end of the game\./);
  assert.match(FRENCH, /Ce programme ne détecte pas les fins de partie\./);
});

test('credit line, arcade link and analytics', () => {
  assert.match(html, /Ported to the browser by <a href="https:\/\/github\.com\/linkingtechnologies\/libre-arcade" target="_blank" rel="noopener">/);
  assert.match(html, /Portato nel browser da <a href="https:\/\/github\.com\/linkingtechnologies\/libre-arcade"/);
  assert.match(html, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(html, /data-goatcounter="https:\/\/grugnetto\.goatcounter\.com\/count" async src="https:\/\/gc\.zgo\.at\/count\.js"/);
});

test('nothing else is loaded from outside', () => {
  const files = ['index.html', 'style.css', ...readdirSync(new URL('../public/src', import.meta.url)).map((name) => `src/${name}`)];
  const allowed = /github\.com\/linkingtechnologies\/libre-arcade|grugnetto\.goatcounter\.com|gc\.zgo\.at|www\.w3\.org/;
  for (const file of files) {
    for (const [url] of read(file).matchAll(/https?:\/\/[^\s"'<>)]+/g)) assert.match(url, allowed, `${file}: ${url}`);
  }
});
