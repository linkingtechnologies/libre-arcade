// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The page: the collection's rules, and the pictures of the original.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { drawBoard, pictureNames } from '../public/src/draw.js';
import { newBoard } from '../public/src/engine.js';
import { describe, words, LANGUAGES } from '../public/src/i18n.js';
import { parseRules } from '../public/src/rules.js';
import { VARIANTS, facts } from '../public/src/variants.js';
import { readXpm } from '../tools/xpm.mjs';

const at = (path) => new URL(`../public/${path}`, import.meta.url);
const read = (path) => readFileSync(at(path), 'utf8');
const html = read('index.html');
const load = (file) => parseRules(read(`data/rules/${file}`));

// The pictures are 8-bit RGBA PNG files without interlacing.
function readPng(url) {
  const file = readFileSync(url);
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  assert.deepEqual([file[24], file[25], file[28]], [8, 6, 0], `${url}: kind of PNG`);
  const parts = [];
  for (let offset = 8; offset < file.length;) {
    const length = file.readUInt32BE(offset);
    if (file.toString('latin1', offset + 4, offset + 8) === 'IDAT') parts.push(file.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const line = width * 4;
  const data = new Uint8Array(line * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (line + 1)];
    for (let x = 0; x < line; x += 1) {
      const left = x >= 4 ? data[y * line + x - 4] : 0;
      const up = y ? data[(y - 1) * line + x] : 0;
      const corner = y && x >= 4 ? data[(y - 1) * line + x - 4] : 0;
      let guess = [0, left, up, (left + up) >> 1][filter];
      if (filter === 4) {
        const p = left + up - corner;
        const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      data[y * line + x] = (raw[y * (line + 1) + 1 + x] + guess) & 255;
    }
  }
  return { width, height, data };
}

test('the pictures have the pixels of the original ones', () => {
  const names = readdirSync(at('pictures/50'));
  assert.equal(names.length, 8);
  for (const name of names) {
    const mine = readPng(at(`pictures/50/${name}`));
    const theirs = readXpm(new URL(`../reference/hnefatafl/data/xlib/50/${name.replace('png', 'xpm')}`, import.meta.url));
    assert.deepEqual([mine.width, mine.height], [theirs.width, theirs.height], name);
    for (let i = 0; i < mine.data.length; i += 4) {
      // Transparent pixels may carry any colour.
      if (theirs.data[i + 3] === 0) assert.equal(mine.data[i + 3], 0, `${name} ${i / 4}`);
      else assert.deepEqual(mine.data.slice(i, i + 4), theirs.data.slice(i, i + 4), `${name} ${i / 4}`);
    }
  }
});

test('every variant finds its pictures and draws inside its board', () => {
  const shipped = readdirSync(at('pictures/50'));
  for (const { file } of VARIANTS) {
    const rules = load(file);
    for (const name of pictureNames(rules)) assert.ok(shipped.includes(`${name}.png`), `${file}: ${name}`);
    const used = new Set();
    let outside = 0;
    const inside = (x, y, width, height) => {
      if (x < 0 || y < 0 || x + width > rules.width * 50 || y + height > rules.height * 50) outside += 1;
    };
    drawBoard({
      picture: (name, x, y) => {
        used.add(name);
        inside(x, y, 1, 1);
      },
      fill: (colour, x, y, width, height) => inside(x, y, width, height),
    }, rules, newBoard(rules).pieces, '50', { selected: 0, marked: [0, rules.length - 1], last: [0, rules.width - 1] });
    assert.equal(outside, 0, file);
    for (const name of used) assert.ok(pictureNames(rules).includes(name), `${file}: ${name}`);
  }
});

test('both languages have the same words and can describe every variant', () => {
  const shape = (value) => (typeof value === 'object' ? Object.entries(value).map(([key, inner]) => [key, shape(inner)]).sort() : typeof value);
  const [first, ...others] = LANGUAGES.map((language) => shape(words(language)));
  for (const other of others) assert.deepEqual(other, first);
  for (const [, key] of html.matchAll(/data-say="(\w+)"/g)) assert.equal(typeof words('it')[key], 'string', key);
  for (const language of LANGUAGES) {
    for (const { file } of VARIANTS) assert.doesNotMatch(describe(language, facts(load(file))), /undefined/, file);
  }
});

test('credit line, arcade link and analytics', () => {
  assert.match(html, /Ported to the browser by <a href="https:\/\/github\.com\/linkingtechnologies\/libre-arcade" target="_blank" rel="noopener">/);
  assert.match(html, /Portato nel browser da <a href="https:\/\/github\.com\/linkingtechnologies\/libre-arcade"/);
  assert.match(html, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(html, /data-goatcounter="https:\/\/grugnetto\.goatcounter\.com\/count" async src="https:\/\/gc\.zgo\.at\/count\.js"/);
});

test('nothing else is loaded from outside', () => {
  const files = ['index.html', 'style.css', ...readdirSync(at('src')).map((name) => `src/${name}`)];
  const allowed = /github\.com\/linkingtechnologies\/libre-arcade|grugnetto\.goatcounter\.com|gc\.zgo\.at|www\.w3\.org/;
  for (const file of files) {
    for (const [url] of read(file).matchAll(/https?:\/\/[^\s"'<>)]+/g)) assert.match(url, allowed, `${file}: ${url}`);
  }
});

test('the original notices travel with the game', () => {
  assert.deepEqual(readFileSync(at('LICENSE-ISC.txt')), readFileSync(new URL('../reference/hnefatafl/LICENSE', import.meta.url)));
});
