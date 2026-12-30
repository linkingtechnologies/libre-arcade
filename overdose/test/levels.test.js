// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { LEVELS } from '../public/src/levels.js';
import { originalLevels, renderModule } from '../tools/convert-levels.mjs';
import { readLha } from '../tools/lha.mjs';

const reference = (name) => new URL(`../reference/${name}`, import.meta.url);

test('the archives are the ones from Aminet', async () => {
  const sums = await readFile(reference('SHA256SUMS'), 'utf8');
  for (const line of sums.trim().split('\n')) {
    const [sum, name] = line.trim().split(/\s+\*?/);
    const found = createHash('sha256').update(await readFile(reference(name))).digest('hex');
    assert.equal(found, sum, name);
  }
});

test('the released game contains every file its source includes', async () => {
  const source = readLha(await readFile(reference('Overdose_src.lha')));
  const game = Buffer.from(readLha(await readFile(reference('overdose.lha'))).get('overdose/Overdose'));
  const text = Buffer.from(source.get('overdose/hihi23')).toString('latin1');
  const included = [...text.matchAll(/"((?:gfx|samps|levels)\/[^"]+)"/g)].map((m) => m[1].toLowerCase());
  assert.equal(new Set(included).size, 19);
  const files = new Map([...source].map(([name, data]) => [name.toLowerCase(), data]));
  for (const name of included) {
    assert.ok(game.includes(Buffer.from(files.get(`overdose/${name}`))), name);
  }
});

test('levels.js is what the converter makes of the original file', async () => {
  const levels = await originalLevels();
  assert.deepEqual(LEVELS, levels);
  const written = await readFile(new URL('../public/src/levels.js', import.meta.url), 'utf8');
  assert.equal(written.replace(/\r\n/g, '\n'), renderModule(levels));
});

test('50 levels with distinct passwords the letter board can type, and no bombs', () => {
  assert.equal(LEVELS.length, 50);
  assert.equal(new Set(LEVELS.map((l) => l.code)).size, 50);
  for (const l of LEVELS) {
    assert.match(l.code, /^[A-Z]{8}$/);
    assert.equal(l.bombs, 0);
    assert.ok([2, 3, 4].includes(l.colours));
  }
});
