// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// What can be checked of the page without a browser (tools/page-check.mjs does
// the rest).

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { ARMS, symbolDefs } from '../public/src/arms.js';
import { LANGUAGES, TEXT } from '../public/src/i18n.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const files = (path) => readdirSync(new URL(path, root), { withFileTypes: true, recursive: true })
  .filter((e) => e.isFile()).map((e) => e.name);

test('no picture of the original is in the game or in reference/', () => {
  for (const folder of ['public/', 'reference/']) {
    for (const name of files(folder)) assert.doesNotMatch(name, /\.(jpe?g|png|gif|xpm|gz|rpm)$/i, name);
  }
});

test('sixteen arms with their own names', () => {
  assert.equal(ARMS.length, 16);
  assert.equal(new Set(ARMS.map((a) => a[2])).size, 16);
  assert.equal(new Set(ARMS.map((a) => a[3])).size, 16);
  assert.equal(symbolDefs().match(/<symbol /g).length, 16);
});

test('both languages have the same words', () => {
  assert.deepEqual(Object.keys(TEXT[LANGUAGES[0]]), Object.keys(TEXT[LANGUAGES[1]]));
  const html = read('public/index.html');
  for (const [, key] of html.matchAll(/data-text="(\w+)"/g)) {
    for (const language of LANGUAGES) assert.ok(TEXT[language][key], `${language}.${key}`);
  }
});

test('no remote dependencies but the visit counter', () => {
  const html = read('public/index.html')
    .replace(/https:\/\/(gc\.zgo\.at|grugnetto\.goatcounter\.com)\S*/g, '');
  assert.doesNotMatch(html, /(src|href)="(https?:)?\/\//);
  assert.doesNotMatch(read('public/styles.css'), /url\((["'])?(https?:)?\/\//);
});
