// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The FastSpr re-creation (public/src/engine/fastspr.js) against the FastSpr module itself, run as ARM code on the
// M2b machine: the same bank, sprite, position and clip window must write the same screen bytes. Random cases over
// every bank the game loads, windows narrower than the sprite, and every third sprite at the edges of a window.
// (A larger run of the same comparison, 20,384 cases, was made in M2.)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Machine } from '../tools/m2b/machine.mjs';
import { ARCHIVE_A } from '../tools/m2b/oracle.mjs';
import { loaded, fspBank } from '../public/src/engine/data.js';
import { FastSpr } from '../public/src/engine/fastspr.js';

const DATA = new URL('../public/data/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const BANKS = ['Resources/FSPCHARS', 'Resources/FSPBLOKE', 'Resources/FSPEXPLO', '!Ego/FSPALIENS', '!Ego/FSPBLOCKS',
  '!Psyche/FSPALIENS', '!Psyche/FSPBLOCKS', '!Id/FSPALIENS', '!Id/FSPBLOCKS'];

test('the plot entry writes what the FastSpr module writes', () => {
  const m = new Machine({ zipPath: ARCHIVE_A });
  const mod = m.loadModule('FastSpr');
  const cpu = m.cpu;
  m.swi(mod.swis.FastSpr_GetAddress);
  const plot = cpu.r[0], ws = cpu.r[4];
  const SCR = 0x200000, AREA = 0x300000, N = 320 * 256;
  cpu.r[0] = SCR; m.swi(mod.swis.FastSpr_ScreenBank);
  let seed = 7;
  const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };
  let cases = 0;
  for (const p of BANKS) {
    const bytes = loaded(new Uint8Array(readFileSync(join(DATA, p))));
    const bank = fspBank(bytes, p);
    cpu.load(AREA, bytes);
    const one = (n, x, y, lx, ly, hx, hy) => {
      cpu.m8.fill(0x55, SCR, SCR + N);
      cpu.write32(ws + 24, AREA); cpu.write32(ws + 28, lx); cpu.write32(ws + 32, ly); cpu.write32(ws + 36, hx); cpu.write32(ws + 40, hy);
      m.callArm(plot, { 0: n, 1: x, 2: y });
      const js = new Uint8Array(2 * N).fill(0x55);
      const f = new FastSpr(js);
      f.area = bank; f.lx = lx; f.ly = ly; f.hx = hx; f.hy = hy;
      f.plot(n, x, y);
      for (let i = 0; i < N; i++) if (js[i] !== cpu.m8[SCR + i]) assert.fail(`${p} sprite ${n} at (${x}, ${y}), clip ${lx},${ly}-${hx},${hy}: byte (${i % 320}, ${(i / 320) | 0})`);
      cases++;
    };
    for (let t = 0; t < 150; t++) {
      const lx = rnd(160), ly = rnd(128);
      one(rnd(bank.count), rnd(360) - 20, rnd(300) - 20, lx, ly, lx + 1 + rnd(320 - lx), ly + 1 + rnd(256 - ly));
    }
    for (let t = 0; t < 100; t++) { // windows narrower than the sprite: cut on both sides
      const n = rnd(bank.count), s = bank.sprites[n];
      if (!s) continue;
      const lx = 20 + rnd(260), ly = 20 + rnd(200), hx = lx + 1 + rnd(12), hy = ly + 1 + rnd(30);
      one(n, lx - rnd(s.w) + s.xcen + rnd(8), ly - rnd(10) + s.ycen, lx, ly, hx, hy);
    }
    for (let n = 0; n < bank.count; n += 3) { // each sprite across each edge of a window
      const s = bank.sprites[n];
      if (!s) continue;
      for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
        one(n, 40 + s.xcen + dx, 30 + s.ycen + dy, 40, 30, 40 + s.w, 30 + s.h);
        one(n, 40 + s.xcen + dx - s.w + 1, 30 + s.ycen + dy, 40, 30, 300, 250);
      }
    }
  }
  assert.ok(cases > 1500, `${cases} cases`);
});
