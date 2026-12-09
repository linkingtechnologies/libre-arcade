// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Format layer: the JS decoders of public/src/engine/data.js against the game's own
// decoder, the Blitz module's Blitz_HammerOp run as ARM code on the M2b machine, for every compressed file the game
// loads; then the structure of every decoded bank, board, sample and tune; then the generated D2 module.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Machine } from '../tools/m2b/machine.mjs';
import { ARCHIVE_A } from '../tools/m2b/oracle.mjs';
import { generate, OUT } from '../tools/m2/gen-d2.mjs';
import { isHammered, unhammer, loaded, fspBank, boardInfo, voiceInfo, musicInfo, paletteRGB } from '../public/src/engine/data.js';
import { defaultPalette } from '../tools/m2b/machine.mjs';

const DATA = new URL('../public/data/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const manifest = JSON.parse(readFileSync(join(DATA, 'manifest.json'), 'utf8'));
const read = (p) => new Uint8Array(readFileSync(join(DATA, p)));

test('every Hmr file decodes to the bytes Blitz_HammerOp (the module, as ARM code) produces', () => {
  const m = new Machine({ zipPath: ARCHIVE_A });
  const blitz = m.loadModule('Blitz');
  const name = m.rmaAlloc(64);
  const run = (regs) => { for (const [k, v] of Object.entries(regs)) m.cpu.r[+k] = v >>> 0; m.swi(blitz.swis.Blitz_HammerOp); return m.cpu.r.slice(); };
  let n = 0;
  for (const f of manifest.files) {
    const raw = read(f.path);
    if (!isHammered(raw)) continue;
    m.cpu.writeString(name, `Asylum:${f.riscos}`);
    const size = run({ 0: 0, 1: name, 2: 0 })[3];
    m.cpu.m8.fill(0xaa, 0x100000, 0x100000 + size + 64);
    run({ 0: 1, 1: name, 2: 0, 3: 0x100000 });
    const js = unhammer(raw);
    // the size Blitz reports is the one in the header; !Id.Neurons.Cell7's data run one byte past it, and Blitz writes
    // that byte too (past the space the game set aside for the file), as the JS decoder does
    assert.equal(size, raw[4] | (raw[5] << 8) | (raw[6] << 16) | (raw[7] << 24), `${f.path}: reported size`);
    assert.equal(js.length, f.path === '!Id/Neurons/CELL7' ? size + 1 : size, `${f.path}: decoded length`);
    assert.ok(js.every((b, i) => b === m.cpu.m8[0x100000 + i]), `${f.path}: bytes`);
    assert.equal(m.cpu.m8[0x100000 + js.length], 0xaa, `${f.path}: nothing written after the decoded bytes`);
    n++;
  }
  assert.equal(n, 41); // per zone Brain, FSPBlocks, FSPAliens, Backfile, Neurons.Backfile, 8 cells; FSPBloke, FSPExplo
});

test('sprite banks, boards, backdrops, samples and tunes have the structure the game relies on', () => {
  const counts = { 'Resources/FSPCHARS': 48, 'Resources/FSPBLOKE': 77, 'Resources/FSPEXPLO': 32, '!Ego/FSPALIENS': 12, '!Psyche/FSPALIENS': 19,
    '!Id/FSPALIENS': 19, '!Ego/FSPBLOCKS': 254, '!Psyche/FSPBLOCKS': 254, '!Id/FSPBLOCKS': 201 };
  for (const [p, c] of Object.entries(counts)) {
    const b = fspBank(loaded(read(p)), p);
    assert.equal(b.count, c, p);
    for (const s of b.sprites) {
      if (!s) continue;
      for (let r = 0; r < s.h; r++) {
        assert.ok(s.rows[r] <= s.rows[r + 1], `${p}: rows in order`);
        for (let k = s.rows[r]; k < s.rows[r + 1]; k++) { // each pixel word in its row, inside the sprite
          const q = b.words[k] >>> 8;
          assert.ok(b.words[k] >= 0 && Math.floor(q / 320) === r && q % 320 < s.w, `${p}: pixel word ${k}`);
        }
      }
    }
  }
  for (const f of manifest.files) {
    const d = loaded(read(f.path));
    if (/BRAIN$|CELL\d$/i.test(f.path)) {
      const b = boardInfo(d);
      assert.equal(b.first, 0, f.path);
      const extra = f.path === '!Id/Neurons/CELL7' ? 1 : 0; // one byte more than its header says (M0, recorded)
      assert.equal(b.tiles, b.width * b.height + extra, f.path);
    } else if (/BACKFILE$/i.test(f.path)) assert.equal(d.length, 1536, f.path);
    else if (/^Voices\//.test(f.path)) assert.equal(voiceInfo(d).length, voiceInfo(d).samples, f.path);
    else if (/Music\d$/.test(f.path)) assert.ok(musicInfo(d).sections.length > 0, f.path);
  }
});

test('the palette is the one the oracle shows (VIDC mode 13 default)', () => {
  for (let i = 0; i < 256; i++) assert.deepEqual(paletteRGB(i), defaultPalette(i), `colour ${i}`);
});

test('public/src/engine/d2.js is what tools/m2/gen-d2.mjs makes from D2 and the GameCode', () => {
  assert.equal(readFileSync(OUT, 'utf8'), generate());
});
