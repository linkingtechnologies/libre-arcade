// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The preserved originals are as recorded, and the disk image (which holds other people's tools) is not here.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const reference = new URL('../reference/', import.meta.url);

test('the files of reference/ have the recorded SHA-256, and there are no others', () => {
  const recorded = readFileSync(new URL('SHA256SUMS', reference), 'utf8').trim().split('\n').map((line) => line.trim().split(/\s+/));
  for (const [sum, path] of recorded) assert.equal(createHash('sha256').update(readFileSync(new URL(path, reference))).digest('hex'), sum, path);
  assert.deepEqual(readdirSync(new URL('edfries-anteater/', reference)).sort(), recorded.map(([, path]) => path.split('/')[1]).sort());
});

test('no disk or cartridge image is in the folder', () => {
  const walk = (url) => readdirSync(url, { withFileTypes: true }).flatMap((e) => (e.name === 'node_modules' ? [] : e.isDirectory() ? walk(new URL(`${e.name}/`, url)) : [e.name]));
  assert.deepEqual(walk(new URL('../', import.meta.url)).filter((n) => /\.(xfd|atr|rom|car|bin|obj)$/i.test(n)), []);
});
