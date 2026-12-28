// What the port carries of the original, and what it leaves out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DIFFICULTY_LINE, TITLE_GLYPHS, TITLE_SCREEN } from '../public/src/data.js';
import { FRAME_CODES, FRAME_GLYPH } from '../public/src/font.js';
import { TABLES, TITLE_COLOURS } from '../public/src/tables.js';
import { cartridge } from '../tools/lib/cartridge.mjs';
import { dataSource } from '../tools/make-data.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const { image, symbols } = cartridge();
const bytes = (at, length) => [...image.slice(at - 0xa000, at - 0xa000 + length)];

test('data.js is what tools/make-data.mjs takes from the originals', () => {
  assert.equal(read('../public/src/data.js'), dataSource());
});

test('every rule table is the original’s, under its own label', () => {
  for (const [name, table] of Object.entries(TABLES)) {
    const at = symbols.DSPSEA[name] ?? symbols.TITLE[name];
    assert.ok(at, `${name} is a label of the original`);
    assert.deepEqual(table, bytes(at, table.length), name);
  }
  assert.deepEqual(TITLE_COLOURS, bytes(symbols.TITLE.COLTAB, TITLE_COLOURS.length));
});

test('the publisher’s frame and the unused letters of the title are not carried', () => {
  const carried = TITLE_GLYPHS.map(([code]) => code);
  for (const code of FRAME_CODES) {
    assert.ok(!carried.includes(code));
    assert.notDeepEqual(bytes(0xac00 + code * 8, 8), FRAME_GLYPH);
  }
  const shown = new Set([...TITLE_SCREEN, ...DIFFICULTY_LINE, 0xa1, 0xa2, 0xa3, 0xa4].map((c) => c & 63));
  for (const code of carried) assert.ok(shown.has(code), `glyph ${code} is one the title shows`);
});
