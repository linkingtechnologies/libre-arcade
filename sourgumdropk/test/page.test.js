// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { translate } from '../public/src/i18n.js';
import { newGame } from '../tools/scenarios.mjs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = read('public/index.html');

test('the only outside addresses of the page are the credit link and the visitor count', () => {
  const addresses = [...html.matchAll(/(?:src|href|data-goatcounter)="(https?:[^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(addresses)].sort(), [
    'https://gc.zgo.at/count.js',
    'https://github.com/linkingtechnologies/libre-arcade',
    'https://grugnetto.goatcounter.com/count',
  ]);
  for (const file of readdirSync(new URL('../public/src/', import.meta.url)))
    if (file.endsWith('.js') && !['original.js', 'i18n.js'].includes(file)) assert.doesNotMatch(read(`public/src/${file}`), /fetch\(|XMLHttpRequest|https?:\/\//);
});

test('help ends with the credit, in both languages', () => {
  assert.match(html, /Ported to the browser by <a href="https:\/\/github\.com\/linkingtechnologies\/libre-arcade" target="_blank" rel="noopener">Libre Arcade<\/a>\.<\/p>\s*<\/div>/);
  assert.match(html, /Portato nel browser da <a href="https:\/\/github\.com\/linkingtechnologies\/libre-arcade" target="_blank" rel="noopener">Libre Arcade<\/a>\.<\/p>\s*<\/div>/);
  assert.match(read('public/CREDITS.md'), /\[Libre Arcade\]\(https:\/\/github\.com\/linkingtechnologies\/libre-arcade\)/);
});

test('every entry of the menus and every method explanation has an Italian text', () => {
  const game = newGame(0, 1);
  const missing = [];
  const same = new Set(['File', 'About SourGumdropK']);
  const check = (text) => {
    if (translate('it', text) === text && !same.has(text)) missing.push(text);
  };
  const menus = (menu) => {
    for (const entry of menu._entries) {
      if (typeof entry.label === 'string' && /[a-z]{2}/i.test(entry.label)) check(entry.label);
      if (entry.menu) menus(entry.menu);
    }
  };
  for (const button of game.app.menubar._children) if (button._options.menu) menus(button._options.menu);
  for (const button of game.P.SGWG.my_toolbar_buttons) {
    game.tk.click(button, 2);
  }
  for (const [, , text] of game.messages) check(text);
  assert.deepEqual(missing, []);
});

test('the reference files are untouched', () => {
  for (const line of read('reference/SHA256SUMS').trim().split('\n')) {
    const [hash, path] = line.split(/\s+\*?/);
    assert.equal(createHash('sha256').update(readFileSync(new URL(`../reference/${path}`, import.meta.url))).digest('hex'), hash, path);
  }
});
