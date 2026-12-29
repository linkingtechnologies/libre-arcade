// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseLevel, parseSprite, parseTga } from '../public/src/formats.mjs';
import { names, read } from '../tools/compare.mjs';
import { manifest } from '../tools/manifest.mjs';

const of = (extension) => names.filter((name) => name.endsWith(extension));

test('all 45 levels parse to their last byte', () => {
  assert.equal(of('.hlv').length, 45);
  for (const name of of('.hlv')) {
    const bytes = read(name);
    const level = parseLevel(bytes);
    assert.equal(level.size, bytes.length, name);
    assert.equal(level.cells.length, level.rows, name);
  }
});

test('all sprites and pictures parse', () => {
  for (const name of of('.spr')) {
    const bytes = read(name);
    assert.equal(parseSprite(bytes).size, bytes.length, name);
  }
  for (const name of of('.tga')) assert.ok(parseTga(read(name)).pixels.length, name);
});

test('a truncated level is refused', () => {
  const bytes = read('stories/holotzcastle/level003.hlv');
  assert.throws(() => parseLevel(bytes.subarray(0, bytes.length - 2)), RangeError);
});

test('the file list the page loads is up to date', () => {
  assert.deepEqual(JSON.parse(readFileSync(new URL('../public/data/files.json', import.meta.url))), manifest());
});

test('the original archives are the ones recorded', () => {
  const sums = {
    'holotz-castle_1.3.14.orig.tar.gz': '42903559a9821b39eac6eba7730be0fcba12c9ad861ba2691f372c54371039b1',
  };
  for (const [name, sum] of Object.entries(sums)) {
    assert.equal(createHash('sha256').update(readFileSync(new URL(`../reference/${name}`, import.meta.url))).digest('hex'), sum);
  }
});
