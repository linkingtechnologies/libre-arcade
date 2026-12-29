// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Confronto con una traccia registrata dall'oracolo C (vedi tools/README.md).
// Rigenerarla con: node tools/casi.mjs 1 150, poi l'oracolo, poi gzip.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { confronta } from '../tools/traccia.mjs';
import { VARIANTI } from '../public/src/engine/varianti.js';

test('il motore fa esattamente come XPat2 1.07 sulla traccia registrata', () => {
  const testo = gunzipSync(readFileSync(new URL('fixtures/traccia.txt.gz', import.meta.url))).toString();
  const { partite, passi, differenze } = confronta(testo);
  assert.deepEqual(differenze, []);
  assert.ok(partite >= VARIANTI.length);
  assert.ok(passi >= partite * 150);
  for (const v of VARIANTI) assert.ok(testo.includes(` ${v.nome}\n`), `manca ${v.nome}`);
});
