// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { digest } from '../tools/digest.mjs';
import { rgb } from '../tools/pictures.mjs';
import { runScenes } from '../tools/scenes.mjs';
import { faviconSvg, pixmapModule } from '../tools/xpm.mjs';
import { readOptions } from '../public/src/options.js';

test('the pixmaps are the XPM files of the original', () => {
  const written = readFileSync(new URL('../public/src/pixmaps.js', import.meta.url), 'utf8');
  assert.equal(written.replaceAll('\r\n', '\n'), pixmapModule());
  const icon = readFileSync(new URL('../public/favicon.svg', import.meta.url), 'utf8');
  assert.equal(icon.replaceAll('\r\n', '\n'), faviconSvg());
});

test('same pictures as the original (recorded by tools/frames.mjs)', () => {
  const expected = JSON.parse(readFileSync(new URL('./fixtures/frames.json', import.meta.url), 'utf8'));
  const { shots } = runScenes();
  assert.equal(shots.length, Object.keys(expected).length);
  for (const shot of shots) assert.equal(digest(rgb(shot.data)), expected[shot.name], shot.name);
});

test('the URL takes the -geometry and -m of the original', () => {
  assert.deepEqual(readOptions(''), { columns: 30, rows: 16, mines: 0 });
  assert.deepEqual(readOptions('?geometry=12x16&mines=40'), { columns: 12, rows: 16, mines: 40 });
  assert.deepEqual(readOptions('?geometry=1x999&mines=-3'), { columns: 12, rows: 60, mines: 0 });
});
