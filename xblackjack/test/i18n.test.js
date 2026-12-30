// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { TEXT, cellText, initialLanguage, translate } from '../public/src/i18n.js';

const fixtures = new URL('./fixtures/', import.meta.url);
const states = readdirSync(fixtures).filter((name) => name.endsWith('.jsonl.gz')).flatMap((name) =>
  gunzipSync(readFileSync(new URL(name, fixtures))).toString('utf8').split('\n').slice(1).filter(Boolean)
    .map((line) => JSON.parse(line)));

test('both languages have the same words', () => {
  assert.deepEqual(Object.keys(TEXT.it).sort(), Object.keys(TEXT.en).sort());
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  for (const [, key] of html.matchAll(/data-text="(\w+)"/g)) assert.ok(TEXT.en[key], key);
});

test('every message the original wrote in the recorded runs has its Italian', () => {
  const messages = new Set(states.flatMap((s) => [s.msg, s.shuffle, s.pay].filter(Boolean)));
  assert.ok(messages.size > 100);
  for (const message of messages) {
    const italian = translate('it', message);
    assert.notEqual(italian, null, message);
    assert.doesNotMatch(italian, /\b(since|split|you|the|hand|Dealer|Always|Never)\b/, message);
  }
});

test('every word in the hint tables has its Italian', () => {
  const cells = new Set(states.flatMap((s) => (s.table ? s.table.cells.map((cell) => cell[1]) : [])));
  const words = [...cells].filter((text) => /[a-z]{2}/.test(text));
  assert.ok(words.length >= 8);
  for (const text of words) assert.notEqual(cellText('it', text), text, text);
});

test('some messages, as the player reads them', () => {
  assert.equal(translate('en', 'Click me for clues.  Scale on right controls autoplay.'),
    'Place your bet. Press here for a clue.');
  assert.equal(translate('en', 'Stand, since 3 is greater than 1\n'), 'Stand, since 3 is greater than 1');
  assert.equal(translate('it', 'Dealer has 17, you have 20.  You won $5'), 'Il banco ha 17, tu 20.  Vinci $5.');
  assert.equal(translate('it', 'Dealer BLACKJACK!  Push, you were insured.'),
    'Blackjack del banco!  Pari: eri assicurato.');
  assert.equal(translate('it', 'Always split Aces on Ace'), 'Dividi sempre la coppia di assi contro un asso.');
  assert.equal(translate('it', 'Never split Sixs on Ten'), 'Non dividere mai la coppia di 6 contro un 10.');
  assert.equal(translate('it', 'Always hit hard 12 on Deuce.\n'), 'Con 12 duro chiedi sempre carta contro un 2.');
});

test('the language is the one chosen here, in the arcade, or the browser\'s', () => {
  assert.equal(initialLanguage(['en', 'it'], 'it-IT'), 'en');
  assert.equal(initialLanguage([null, 'it'], 'en-GB'), 'it');
  assert.equal(initialLanguage([null, null], 'it-IT'), 'it');
  assert.equal(initialLanguage([null, 'xx'], 'fr-FR'), 'en');
});
