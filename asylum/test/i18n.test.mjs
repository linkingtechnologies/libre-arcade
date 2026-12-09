// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The Italian text (engine/i18n.js): every English record has its translation, in glyphs the font has, inside the screen, in the
// order and at the addresses the game reads them; the menus' marks land on the first glyph of their records; the English text
// round-trips through the glyph table (so the table is the game's); a game runs through the prelude and the menus in Italian.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CODE_DATA, CODE_MARKS } from '../public/src/engine/d2.js';
import { LABELS, IT, IT_WEAPONS, build, recordsOf, encode, decode, widthOf, applyLanguage } from '../public/src/engine/i18n.js';
import { codeAt, markAddr, TEXTAREA } from '../public/src/engine/ram.js';
import { makeGame } from '../public/src/engine/loader.js';
import { run } from '../public/src/engine/game.js';
import { vsync } from '../public/src/engine/io.js';
import { memoryStore } from '../public/src/engine/files.js';
import { allFiles, KEYS } from '../tools/m5/flow-fixture.mjs';

test('the glyph table is the game\'s: every English record encodes back to its own bytes', () => {
  for (const [label, n] of Object.entries(LABELS)) {
    for (const r of recordsOf(CODE_DATA[label][1], n)) assert.deepEqual([...encode(decode(r.text))], [...r.text], `${label}: ${decode(r.text)}`);
  }
  const wb = CODE_DATA.weapmestab[1], dv = new DataView(wb.buffer, wb.byteOffset);
  for (let i = 0; i < 16; i++) { const r = recordsOf(wb, 1, dv.getInt32(i * 4, true))[0]; assert.deepEqual([...encode(decode(r.text))], [...r.text]); }
});

test('every label has as many Italian texts as English records, and none is left out', () => {
  for (const [label, n] of Object.entries(LABELS)) {
    if (!(label in IT)) { assert.ok(/^bonus\d+mes$/.test(label), `${label} is not translated`); continue; } // "BONUS 10000" is the same word
    assert.equal(IT[label].length, n, label);
  }
  assert.equal(IT_WEAPONS.length, 16);
});

test('the Italian records keep the English headers but the x, fit the screen, and are found one after the other as the game does', () => {
  const b = build();
  for (const [label, a] of Object.entries(b.areas)) {
    const scrolling = label === 'weapmestab';
    a.records.forEach((r, i) => {
      assert.deepEqual([...a.bytes.subarray(r.off, r.off + 4)], [...r.en.header.subarray(0, 4)], `${label} ${i}: time`);
      assert.deepEqual([...a.bytes.subarray(r.off + 8, r.off + 20)], [...r.en.header.subarray(8, 20)], `${label} ${i}: y and speeds`);
      const w = widthOf(r.glyphs);
      assert.ok(r.glyphs.length > 0, `${label} ${i}`);
      const xspeed = r.en.header.subarray(12, 16).some((x) => x !== 0); // a message that slides in from the side starts off the screen
      if (!scrolling && !xspeed) {
        assert.ok(r.x >= 8 && r.x + w <= 308, `${label} ${i} ${decode(r.glyphs)}: ${r.x}..${r.x + w}`);
      }
      if (scrolling) assert.ok(w <= 880, `${label} ${i} scrolls for 400 frames at 3 pixels: ${w}`);
    });
    if (!scrolling) { // the walk `message` makes: from +24 to the end, then to a word
      const walked = recordsOf(a.bytes, a.records.length);
      assert.deepEqual(walked.map((r) => r.off), a.records.map((r) => r.off), label);
      assert.deepEqual(walked.map((r) => decode(r.text)), a.records.map((r) => decode(r.glyphs)), label);
    }
  }
  // the weapon table: sixteen offsets to records
  const w = b.areas.weapmestab, dv = new DataView(w.bytes.buffer);
  for (let i = 0; i < 16; i++) assert.equal(dv.getInt32(i * 4, true), w.records[i].off, `weapon ${i}`);
});

test('the marks: English ones are D2\'s, Italian ones the first glyph of the same record', () => {
  for (const [name, off] of Object.entries(CODE_MARKS)) assert.equal(markAddr(name), 0x9500 + off);
  const b = build();
  for (const [name, off] of Object.entries(b.marks)) {
    const area = Object.values(b.areas).find((a) => off >= a.at && off < a.at + a.bytes.length);
    assert.equal(decode(area.bytes.subarray(off - area.at, off - area.at + 1)), '-', `${name} is on a marker`);
  }
});

test('a game in Italian: the prelude and the menus come up in the new text, and the English one is put back', () => {
  const g = makeGame(allFiles(), { seed: 0 });
  g.store = memoryStore();
  applyLanguage(g, 'it');
  try {
    assert.equal(codeAt('optionsmes'), TEXTAREA + build().areas.optionsmes.at);
    const gen = run(g);
    const tick = () => { vsync(g); return gen.next().done; };
    const texts = () => {
      const out = [];
      for (let e = 0; e < 32; e++) {
        const at = g.v.textadr + e * 24;
        if (g.ram.ldr(at) === 0) continue;
        let p = g.ram.ldr(at + 20), s = '';
        while (g.ram.u8[p]) s += decode([g.ram.u8[p++]]);
        out.push(s);
      }
      return out;
    };
    gen.next();
    for (let i = 0; i < 40; i++) assert.equal(tick(), false);
    assert.ok(texts().includes('PRESENTA'), texts().join('|'));
    g.io.keyDown(KEYS.space.key, 32);
    for (let i = 0; i < 6; i++) tick();
    g.io.keyUp(KEYS.space.key);
    for (let i = 0; i < 12; i++) tick();
    assert.ok(texts().includes('OPZIONI'), texts().join('|'));
    g.io.keyDown(KEYS['2'].key, 50);
    for (let i = 0; i < 6; i++) tick();
    g.io.keyUp(KEYS['2'].key);
    for (let i = 0; i < 12; i++) tick();
    g.io.keyDown(KEYS['1'].key, 49);
    for (let i = 0; i < 6; i++) tick();
    g.io.keyUp(KEYS['1'].key);
    for (let i = 0; i < 12; i++) tick();
    assert.ok(texts().includes('-1. NESSUN SUONO') || texts().some((t) => t.endsWith('1. NESSUN SUONO')), texts().join('|')); // the sound menu, its marker rewritten
  } finally {
    applyLanguage(g, 'en');
  }
  assert.equal(codeAt('optionsmes'), 0x9500 + CODE_DATA.optionsmes[0]);
});
