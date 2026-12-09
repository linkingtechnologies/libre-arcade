// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Engine arithmetic and the loader, with hand-computed values (the comparisons with the original are the parity tests).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeState, codeAt, A } from '../public/src/engine/ram.js';
import { FastSpr } from '../public/src/engine/fastspr.js';
import { scoreadd } from '../public/src/engine/hud.js';
import { translate, backtranslate } from '../public/src/engine/board.js';
import { loadgame } from '../public/src/engine/loader.js';
import { frame } from '../public/src/engine/game.js';
import { loadFiles } from '../tools/m3/physics-fixture.mjs';

test('scoreadd adds into the eight digit bytes, with carries; the carry out of the top digit is lost', () => {
  const g = makeState(FastSpr);
  g.v.addtabadr = codeAt('addtab');
  const set = (s) => [...s].forEach((c, i) => { g.ram.u8[A.plscore + i] = +c; });
  const get = () => Array.from({ length: 8 }, (_, i) => g.ram.u8[A.plscore + i]).join('');
  set('00000000'); g.v.plscoreadd = 1234; scoreadd(g); assert.equal(get(), '00001234');
  set('00009999'); g.v.plscoreadd = 1; scoreadd(g); assert.equal(get(), '00010000');
  set('99999999'); g.v.plscoreadd = 5; scoreadd(g); assert.equal(get(), '00000004');
  assert.equal(g.v.plscoreadd, 0);
});

test('translate and backtranslate are inverse on tile corners', () => {
  const g = loadgame(loadFiles('!Ego'), '!Ego');
  for (const [x, y] of [[0, 0], [5, 7], [100, 20], [255, 255]]) {
    g.r[0] = x << 12; g.r[1] = y << 12;
    translate(g);
    backtranslate(g);
    assert.equal(g.r[0], x << 12);
    assert.equal(g.r[1], y << 12);
  }
});

test('a new game in each zone starts on the board, with two lives and full strength, and runs frames', () => {
  for (const zone of ['!Ego', '!Psyche', '!Id']) {
    const g = loadgame(loadFiles(zone), zone, { seed: 7 });
    assert.equal(g.v.lives, 2);
    assert.equal(g.v.plstrength, 27648);
    assert.ok(g.v.xpos > 0 && g.v.xpos < g.v.xposmax && g.v.ypos > 0 && g.v.ypos < g.v.yposmax);
    for (let i = 0; i < 100; i++) frame(g);
    assert.equal(g.v.framectr, 100);
    assert.ok(g.v.falling === 0 || g.v.falling === 0xff, 'standing after settling');
  }
});
