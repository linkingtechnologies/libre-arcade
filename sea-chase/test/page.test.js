import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../public/${path}`, import.meta.url), 'utf8');

test('the page loads nothing from elsewhere but the visit counter', () => {
  const html = read('index.html');
  assert.match(html, /<script data-goatcounter="https:\/\/grugnetto\.goatcounter\.com\/count" async src="https:\/\/gc\.zgo\.at\/count\.js"><\/script>/);
  const remote = [...html.matchAll(/(?:src|href)="((?:https?:)?\/\/[^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(remote, ['https://gc.zgo.at/count.js']);
  const code = ['app.js', ...readdirSync(new URL('../public/src/', import.meta.url)).map((f) => `src/${f}`)];
  for (const file of code) assert.doesNotMatch(read(file), /fetch\(|XMLHttpRequest|from 'https?:/, file);
});

test('what is published carries the licences', () => {
  const credits = read('CREDITS.txt');
  assert.match(credits, /Copyright \(c\) 1983 Ed Fries/);
  assert.match(credits, /Romox/);
  assert.match(read('LICENSE'), /GNU GENERAL PUBLIC LICENSE\s+Version 3/);
});
