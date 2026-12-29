import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

test('the graphics are the original files, byte for byte', () => {
  const names = readdirSync(at('public/graphics'));
  assert.deepEqual(names, readdirSync(at('reference/twind-1.1.0/graphics')));
  for (const name of names) {
    assert.ok(readFileSync(at(`public/graphics/${name}`)).equals(readFileSync(at(`reference/twind-1.1.0/graphics/${name}`))), name);
  }
});

test('no original sound or music is distributed', () => {
  const files = readdirSync(at('.'), { recursive: true }).filter((f) => !f.startsWith('node_modules'));
  assert.deepEqual(files.filter((f) => /\.(wav|ogg|mp3)$/i.test(f)), []);
});

test('the page loads nothing from elsewhere, except the visit counter', () => {
  const sources = ['public/index.html', 'public/styles.css', ...readdirSync(at('public/src')).map((f) => `public/src/${f}`)];
  for (const source of sources) {
    const text = readFileSync(at(source), 'utf8')
      .replaceAll('https://grugnetto.goatcounter.com/count', '')
      .replaceAll('https://gc.zgo.at/count.js', '')
      // drawn on the menu, not loaded
      .replaceAll('http://twind.sourceforge.net', '');
    assert.doesNotMatch(text, /https?:\/\/|["'(]\/\//, source);
  }
});
