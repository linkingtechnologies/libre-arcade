// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M5 pieces checked on their own: the score-file check byte against the files the game wrote on real machines (archive A), the
// files layer's round trips, the Blitz_Wait model against the module, the clear window against the module.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openZip } from '../tools/m1/zip.mjs';
import { ARCHIVE_A } from '../tools/m2b/oracle.mjs';
import { ROOT } from '../tools/m2/state.mjs';
import { runProbe, SEQUENCES } from '../tools/m5/blitz-probe.mjs';
import { probe as clearProbe } from '../tools/m5/clear-probe.mjs';
import { allFiles, scoreFile } from '../tools/m5/flow-fixture.mjs';
import { crc, loadscores, savescores, loadconfig, saveconfig, permitid, memoryStore, SCORE_BYTES } from '../public/src/engine/files.js';
import { makeGame } from '../public/src/engine/loader.js';
import { VARS } from '../public/src/engine/ram.js';
import { K } from '../public/src/engine/d2.js';

test('the check byte of every HighScores file the game wrote on a real machine is the engine\'s CRC', () => {
  const z = openZip(ARCHIVE_A);
  const names = z.names().filter((n) => /highscores$/i.test(n));
  assert.ok(names.length >= 4, `${names.length} files`);
  for (const n of names) {
    const f = z.read(n);
    assert.equal(f.length, SCORE_BYTES, n);
    assert.equal(crc(f.subarray(0, 65)) & 0xff, f[65], n);
  }
});

const game = () => { const g = makeGame(allFiles(), { seed: 0 }); g.store = memoryStore(); return g; };
const table = (g) => Buffer.from(g.ram.u8.subarray(VARS + K.highscorearea, VARS + K.highscorearea + 66)).toString('latin1');

test('scores: no file or a wrong check byte gives the five defaults; a saved table loads back', () => {
  const g = game();
  g.v.mentalzone = 2;
  loadscores(g);
  assert.equal(table(g).slice(0, 65), '00000000 PSY\n'.repeat(5));
  const t = scoreFile([['00004000', 'AAA'], ['00002000', 'BBB'], ['00001000', 'CCC'], ['00000500', 'DDD'], ['00000100', 'EEE']]);
  g.store.set('scores-psyche', t);
  loadscores(g);
  assert.equal(table(g), Buffer.from(t).toString('latin1'));
  const bad = Uint8Array.from(t); bad[65] ^= 1;
  g.store.set('scores-psyche', bad);
  loadscores(g);
  assert.equal(table(g).slice(0, 65), '00000000 PSY\n'.repeat(5));
  g.v.mentalzone = 3; // another zone, another file
  loadscores(g);
  savescores(g);
  assert.ok(g.store.get('scores-id') && !g.store.get('scores-ego'));
  assert.equal(g.store.get('scores-id').length, SCORE_BYTES);
});

test('config and the Id permit: written as the original writes them, read back', () => {
  const g = game();
  g.v.soundvol = 99; g.v.leftkey = 7;
  saveconfig(g);
  assert.equal(g.store.get('config').length, 13);
  const h = game();
  h.store.set('config', g.store.get('config'));
  loadconfig(h);
  assert.equal(h.v.soundvol, 99);
  assert.equal(h.v.leftkey, 7);
  assert.equal(h.v.idpermit, 0);
  permitid(h);
  assert.equal(h.v.idpermit, 1);
  assert.equal(Buffer.from(h.store.get('idpermit')).toString('latin1'), 'You are now permitted to play the ID!!!\r');
  const i = game();
  i.store.set('config', g.store.get('config'));
  i.store.set('idpermit', h.store.get('idpermit'));
  loadconfig(i);
  assert.equal(i.v.idpermit, 1);
});

test('Blitz_Wait: the model takes as many frames as the module in every sequence', { timeout: 120000 }, () => {
  const r = runProbe();
  assert.equal(r.sequences, SEQUENCES.length);
  assert.deepEqual(r.first, []);
  assert.equal(r.differing, 0);
});

test('FastSpr clip and clear window: every window agrees with the module', { timeout: 120000 }, () => {
  const r = clearProbe();
  assert.deepEqual(r.differing, []);
  assert.ok(r.windows >= 130, `${r.windows} windows`);
  const e = JSON.parse(readFileSync(join(ROOT, 'evidence/m5/clear-window.json'), 'utf8'));
  assert.equal(e.differing.length, 0);
});

import { localStore } from '../public/src/engine/store.js';
import { KEY_NUMBERS, ARROW_ALIAS, asciiOf } from '../public/src/engine/keymap.js';

const fakeStorage = (m = new Map()) => ({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, m });

test('localStore: bytes round-trip through base64 under asylum: keys, an absent file is null', () => {
  const st = fakeStorage();
  const s = localStore(st);
  assert.equal(s.persistent, true);
  assert.equal(s.get('config'), null);
  const bytes = Uint8Array.from([0, 1, 127, 128, 255, 0x42]);
  s.set('config', bytes);
  assert.deepEqual([...s.get('config')], [...bytes]);
  assert.ok(st.m.has('asylum:config'));
  assert.deepEqual([...localStore(st).get('config')], [...bytes]); // a later visit
});

test('localStore: a browser that refuses storage, or fills up, still keeps the files for the session', () => {
  const refuse = { getItem: () => null, setItem: () => { throw new Error('denied'); }, removeItem: () => {} };
  const s = localStore(refuse);
  assert.equal(s.persistent, false);
  s.set('scores-ego', Uint8Array.from([1, 2, 3]));
  assert.deepEqual([...s.get('scores-ego')], [1, 2, 3]);
  let full = false;
  const quota = { getItem: () => null, setItem: (k) => { if (k !== 'asylum:probe' && full) throw new Error('quota'); }, removeItem: () => {} };
  const q = localStore(quota);
  full = true;
  q.set('config', Uint8Array.from([9]));
  assert.equal(q.persistent, true);
});

test('keymap: the original defaults are the game\'s, no two physical keys share a number but the keypad and the arrows\' aliases', () => {
  assert.equal(KEY_NUMBERS.KeyZ, 97);
  assert.equal(KEY_NUMBERS.KeyX, 66);
  assert.equal(KEY_NUMBERS.Quote, 79);
  assert.equal(KEY_NUMBERS.Slash, 104);
  assert.equal(KEY_NUMBERS.Enter, 73);
  assert.equal(KEY_NUMBERS.Escape, 0x70);
  const seen = new Map();
  for (const [code, n] of Object.entries(KEY_NUMBERS)) {
    if (/^Numpad/.test(code)) continue;
    assert.ok(!seen.has(n), `${code} and ${seen.get(n)} share ${n}`);
    seen.set(n, code);
  }
  assert.deepEqual(Object.values(ARROW_ALIAS), ['leftkey', 'rightkey', 'upkey', 'downkey']);
  assert.equal(asciiOf({ key: 'a' }), 97);
  assert.equal(asciiOf({ key: 'Enter' }), 13);
  assert.equal(asciiOf({ key: 'ArrowUp' }), undefined);
  assert.equal(asciiOf({ key: 'a', ctrlKey: true }), undefined);
});
