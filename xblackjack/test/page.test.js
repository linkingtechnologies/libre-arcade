// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const root = new URL('../public/', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');

test('the page has the collection\'s link and counter', () => {
  assert.match(html, /<a href="\.\.\/\.\.\/index\.html">Libre Arcade<\/a>/);
  assert.match(html, /data-goatcounter="https:\/\/grugnetto\.goatcounter\.com\/count" async src="https:\/\/gc\.zgo\.at\/count\.js"/);
});

test('nothing else comes from outside', () => {
  const sources = ['index.html', 'styles.css', 'favicon.svg', ...readdirSync(new URL('src/', root)).map((f) => `src/${f}`)];
  for (const name of sources) {
    const text = readFileSync(new URL(name, root), 'utf8')
      .replace(/https:\/\/(grugnetto\.goatcounter\.com|gc\.zgo\.at)\S*/g, '')
      .replaceAll('href="https://github.com/linkingtechnologies/libre-arcade"', '') // a link, not a resource
      .replace('http://www.w3.org/2000/svg', '');
    assert.doesNotMatch(text, /https?:\/\//, name);
  }
});

test('everything the page names is there', () => {
  for (const [, file] of html.matchAll(/(?:href|src)="(?!https:|\.\.\/|#)([^"]+)"/g)) {
    assert.ok(existsSync(new URL(file, root)), file);
  }
});
