// SPDX-License-Identifier: GPL-2.0-or-later
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { convert } from '../tools/convert-art.mjs';
import { keyFor, clickKey, offsetFor, scrollStep } from '../public/src/view.js';
import { TEXT } from '../public/src/text.js';

const file = (name) => readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8');

// Pixels, not bytes: how a PNG is compressed may differ from one system to another.
function pixels(bytes) {
  const data = [];
  for (let at = 8; at < bytes.length; at += bytes.readUInt32BE(at) + 12) {
    if (bytes.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(bytes.subarray(at + 8, at + 8 + bytes.readUInt32BE(at)));
  }
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  const raw = inflateSync(Buffer.concat(data)), rows = [];
  for (let y = 0; y < height; y++) {
    assert.equal(raw[y * (width * 4 + 1)], 0, 'unfiltered rows');
    rows.push(raw.subarray(y * (width * 4 + 1) + 1, (y + 1) * (width * 4 + 1)));
  }
  return { width, height, rgba: Buffer.concat(rows) };
}

test('the pictures are the original ones, converted', () => {
  for (const [name, image] of Object.entries(convert())) {
    const shipped = pixels(readFileSync(new URL(`../public/assets/${name}.png`, import.meta.url)));
    assert.equal(`${shipped.width}x${shipped.height}`, `${image.width}x${image.height}`, name);
    assert.ok(shipped.rgba.equals(image.rgba), name);
  }
});

test('no remote dependencies besides analytics', () => {
  const sources = ['index.html', 'style.css', 'app.js', ...readdirSync(new URL('../public/src/', import.meta.url)).map((f) => `src/${f}`)];
  for (const source of sources) {
    const remote = (file(source).match(/https?:\/\/[^\s"')]+/g) ?? [])
      .filter((url) => !/^https:\/\/(gc\.zgo\.at|grugnetto\.goatcounter\.com)\//.test(url));
    assert.deepEqual(remote, [], source);
  }
  assert.match(file('index.html'), /data-goatcounter="https:\/\/grugnetto\.goatcounter\.com\/count" async src="https:\/\/gc\.zgo\.at\/count\.js"/);
  assert.match(file('index.html'), /href="\.\.\/\.\.\/index\.html"/);
});

test('every label of the page exists in both languages', () => {
  const keys = [...file('index.html').matchAll(/data-t="(\w+)"/g)].map((m) => m[1]);
  for (const lang of ['en', 'it']) for (const key of [...keys, 'welcome', 'welcomeTouch', 'helpText']) assert.ok(TEXT[lang][key], `${lang}.${key}`);
});

test('keys, clicks and camera', () => {
  assert.equal(keyFor({ key: 'Home' }), '7');
  assert.equal(keyFor({ key: '5' }), '5');
  assert.equal(keyFor({ key: 'Insert' }), 'do');
  assert.equal(keyFor({ key: 'toString' }), null);
  const s = { player: { x: 3, y: 3 }, target: { x: 3, y: 3, visible: false } };
  assert.equal(clickKey(s, { x: 2, y: 2 }), '7');
  assert.equal(clickKey(s, { x: 4, y: 4 }), '3');
  assert.equal(clickKey(s, { x: 5, y: 3 }), null);
  s.target.visible = true;
  assert.equal(clickKey(s, { x: 4, y: 3 }), '6');
  assert.equal(clickKey(s, { x: 3, y: 3 }), 'do');
  assert.equal(offsetFor(0, 15, 20), 0);
  assert.equal(offsetFor(10, 15, 20), 3);
  assert.equal(offsetFor(19, 15, 20), 5);
  assert.equal(scrollStep(0, 32), 2);
  assert.equal(scrollStep(32, 0), 30);
});
