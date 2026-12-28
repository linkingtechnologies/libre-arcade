// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { cartridge, diskFile } from '../tools/lib/cartridge.mjs';
import { mac65, segments } from '../tools/lib/mac65.mjs';

const root = new URL('../reference/', import.meta.url);

test('the preserved files are unchanged', () => {
  const lines = readFileSync(new URL('SHA256SUMS', root), 'utf8').trim().split('\n');
  assert.equal(lines.length, 22);
  for (const line of lines) {
    const [sum, path] = line.split('  ');
    assert.equal(createHash('sha256').update(readFileSync(new URL(path, root))).digest('hex'), sum, path);
  }
});

test('the sources rebuild the objects kept with them', () => {
  const { assemble } = mac65(diskFile);
  for (const name of ['DSPSEA', 'TITLE', 'DATSEA']) {
    assert.deepEqual(assemble(`${name}.SRC`).memory, segments(diskFile(`${name}.OBJ`)), name);
  }
});

test('the cartridge window holds the 5812 bytes M0 matched against the cartridge dump', () => {
  const { image, symbols } = cartridge();
  assert.equal(image.length, 8192);
  assert.equal(symbols.DSPSEA.SEACHASE, 0xa000);
  // SHA-256 of the image with everything the disk does not define left at zero
  assert.equal(createHash('sha256').update(image).digest('hex'), 'a4ed947a56fde88aef2edad37cb76d2cdcf090116e208b879353c050b529730a');
});
