// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

import { TEXT, initialLanguage } from '../public/src/i18n.js';

const read = (path) => readFileSync(new URL(`../public/${path}`, import.meta.url), 'utf8');
const html = read('index.html');

test('both languages have the same words', () => {
  assert.deepEqual(Object.keys(TEXT.it), Object.keys(TEXT.en));
});

test('every word the page asks for exists', () => {
  for (const [, key] of html.matchAll(/data-(?:text|label)="([^"]+)"/g)) assert.ok(TEXT.en[key], key);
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
    // the address drawn on the original title screen is only text
    const source = read(`src/${name}`).replaceAll('http://npush.sourceforge.net/', '');
    assert.doesNotMatch(source, /https?:\/\/|fetch\(|XMLHttpRequest/, name);
  }
});

test('the help ends with the credit line in both languages', () => {
  const help = html.slice(html.indexOf('id="help-dialog"'), html.indexOf('</dialog>'));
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
