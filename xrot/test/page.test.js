// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

import fonts from '../public/src/fonts.js';
import pixmaps from '../public/src/pixmaps.js';
import { TEXT, initialLanguage } from '../public/src/i18n.js';
import { EN, IT } from '../public/src/words.js';
import { extents } from '../public/src/window.js';

const read = (path) => readFileSync(new URL(`../public/${path}`, import.meta.url), 'utf8');
const html = read('index.html');

test('both languages have the same words', () => {
  assert.deepEqual(Object.keys(TEXT.it), Object.keys(TEXT.en));
  assert.deepEqual(Object.keys(IT), Object.keys(EN));
  assert.equal(IT.keys.length, EN.keys.length);
  assert.equal(IT.courses.length, 7);
});

test('every word the page asks for exists', () => {
  for (const [, key] of html.matchAll(/data-(?:text|label)="([^"]+)"/g)) assert.ok(TEXT.en[key], key);
});

test('every word in the game window has its letters and fits in it', () => {
  for (const words of [EN, IT]) {
    const lines = [
      ...words.keys.map((s) => [fonts.small, s]),
      [fonts.small, words.push],
      [fonts.roman, words.select],
      ...words.courses.map((s) => [fonts.roman, s]),
      [fonts.italic, `${words.course}  7`],
      [fonts.italic, `${words.result} :  9'59"99`],
      [fonts.italic, `3    9'59"99  WWWWWWWWWW`],
    ];
    for (const [font, line] of lines) {
      for (const ch of line) assert.ok(font.glyphs[ch.charCodeAt(0)], `no glyph for ${ch}`);
      const { left, right } = extents(font, line);
      assert.ok(right - left <= 300, `too wide: ${line}`);
    }
  }
});

test('the original backgrounds are not in the game', () => {
  assert.deepEqual(Object.keys(pixmaps).filter((n) => n.startsWith('bg')), []);
  const reference = readdirSync(new URL('../reference/xrot-2.0.0/pixmap/', import.meta.url));
  assert.deepEqual(reference.filter((n) => n.startsWith('bg')), []);
});

test('the page loads nothing from elsewhere but the visit counter', () => {
  const addresses = [...html.matchAll(/https?:\/\/[^"'\s<]+/g)].map((m) => m[0]);
  const allowed = [
    'https://github.com/linkingtechnologies/libre-arcade',
    'https://grugnetto.goatcounter.com/count',
    'https://gc.zgo.at/count.js',
  ];
  for (const address of addresses) assert.ok(allowed.includes(address), address);
  for (const name of readdirSync(new URL('../public/src/', import.meta.url))) {
    assert.doesNotMatch(read(`src/${name}`), /https?:\/\/|fetch\(|XMLHttpRequest/, name);
  }
});

test('the help ends with the credit line in both languages', () => {
  const help = html.slice(html.indexOf('id="help-dialog"'), html.indexOf('</dialog>', html.indexOf('id="help-dialog"')));
  for (const [lang, line] of [['en', 'Ported to the browser by'], ['it', 'Portato nel browser da']]) {
    const block = help.slice(help.indexOf(`data-lang="${lang}"`));
    const last = block.slice(0, block.indexOf('</div>')).split('<p>').pop();
    assert.match(last.replace(/\s+/g, ' '), new RegExp(`^${line} <a href=[^>]+>Libre Arcade</a>\\.</p> $`));
  }
});

test('the language follows the saved choice, then the browser', () => {
  assert.equal(initialLanguage([null, 'it'], 'en-US'), 'it');
  assert.equal(initialLanguage([null, null], 'it-IT'), 'it');
  assert.equal(initialLanguage(['fr', null], 'fr-FR'), 'en');
});
