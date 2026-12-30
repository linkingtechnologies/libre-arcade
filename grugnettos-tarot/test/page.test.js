// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

import { TEXT } from '../public/src/ui/i18n.js';
import { handLayout, handPosition } from '../public/src/ui/layout.js';
import { DECKS, LEVELS } from '../public/src/ui/setup.js';

const root = new URL('../public/', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');

test('the page has the collection\'s link and counter', () => {
  assert.match(html, /<a href="\.\.\/\.\.\/index\.html">Libre Arcade<\/a>/);
  assert.match(html, /data-goatcounter="https:\/\/grugnetto\.goatcounter\.com\/count" async src="https:\/\/gc\.zgo\.at\/count\.js"/);
});

test('nothing else comes from outside', () => {
  const sources = readdirSync(root, { recursive: true }).filter((name) => /\.(html|css|js|svg)$/.test(name));
  for (const name of sources) {
    const text = readFileSync(new URL(name.replaceAll('\\', '/'), root), 'utf8')
      .replace(/https:\/\/(grugnetto\.goatcounter\.com|gc\.zgo\.at)\S*/g, '')
      .replaceAll('href="https://github.com/linkingtechnologies/libre-arcade"', '') // a link, not a resource
      .replace('http://www.w3.org/2000/svg', '')
      .replace(/http:\/\/www\.(tarotclub\.fr|gnu\.org\/licenses\/)/g, ''); // in the bot's notices
    assert.doesNotMatch(text, /https?:\/\//, name);
  }
});

test('everything the page names is there', () => {
  for (const [, file] of html.matchAll(/(?:href|src)="(?!https:|\.\.\/|#)([^"]+)"/g)) {
    assert.ok(existsSync(new URL(file, root)), file);
  }
});

test('both languages say the same things and credit the port', () => {
  assert.deepEqual(Object.keys(TEXT.en), Object.keys(TEXT.it));
  assert.match(TEXT.it.helpHtml, /Portato nel browser da <a [^>]*>Libre Arcade<\/a>\./);
  assert.match(TEXT.en.helpHtml, /Ported to the browser by <a [^>]*>Libre Arcade<\/a>\./);
});

test('the start screen has a name for every level and deck', () => {
  for (const text of Object.values(TEXT)) {
    for (const level of LEVELS) assert.ok(text.levels[level], level);
    for (const deck of DECKS) assert.ok(text.decks[deck], deck);
  }
});

test('the hand always fits the width, whatever the screen', () => {
  for (const [width, height] of [[359, 732], [796, 322], [1000, 712], [1900, 1000], [304, 500]]) {
    for (let count = 1; count <= 24; count++) {
      const layout = handLayout({ width, height, count });
      assert.ok(layout.rows <= 3);
      for (let i = 0; i < count; i++) {
        const { x, y } = handPosition(layout, width, count, i);
        assert.ok(x >= 0 && x + layout.cw <= width, `${width}x${height}, ${count} cards, card ${i} at ${x}`);
        assert.ok(y + layout.ch <= layout.height);
      }
    }
  }
});
