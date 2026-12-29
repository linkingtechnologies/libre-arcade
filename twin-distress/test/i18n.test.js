import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANGUAGES, TEXT } from '../public/src/i18n.js';

const strings = (value) => (typeof value === 'object' ? Object.values(value).flatMap(strings) : [value]);
const page = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

test('both languages have the same words', () => {
  for (const language of LANGUAGES) {
    assert.deepEqual(Object.keys(TEXT[language]), Object.keys(TEXT.en), language);
    for (const [key, value] of Object.entries(TEXT.en)) {
      if (Array.isArray(value)) assert.equal(TEXT[language][key].length, value.length, key);
    }
  }
});

test('the words can be drawn with the original fonts', () => {
  // the accented letters are built from the base letter and the grave accent
  for (const language of LANGUAGES) {
    for (const value of strings(TEXT[language]).filter((v) => typeof v === 'string')) assert.match(value, /^[ -~àèìù]*$/, value);
  }
});

test('every word the page asks for exists, and there is help in both languages', () => {
  for (const [, key] of page.matchAll(/data-(?:text|label)="(\w+)"/g)) assert.equal(typeof TEXT.en[key], 'string', key);
  for (const language of LANGUAGES) assert.ok(page.includes(`data-help="${language}"`), language);
});
