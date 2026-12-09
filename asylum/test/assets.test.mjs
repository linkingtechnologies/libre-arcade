// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Asset integrity: public/data/ holds exactly the 73 files the shipped game loads, each byte-identical to its member
// of archive A (reference/original-source/asylumsrc.zip, AsylumSrc/Asylum/HamAsylum/!Asylum/).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { openZip } from '../tools/m1/zip.mjs';
import { ARCHIVE_A } from '../tools/m2b/oracle.mjs';
import { shippedFiles } from '../tools/m2/copy-data.mjs';

const DATA = new URL('../public/data/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const manifest = JSON.parse(readFileSync(join(DATA, 'manifest.json'), 'utf8'));

test('public/data/ holds the 73 files the game loads, and nothing else', () => {
  const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [relative(DATA, join(d, n)).replace(/\\/g, '/')]));
  const onDisk = walk(DATA).filter((p) => p !== 'manifest.json').sort();
  assert.deepEqual(onDisk, manifest.files.map((f) => f.path).sort());
  assert.deepEqual(manifest.files.map((f) => f.riscos), shippedFiles().map((f) => f.riscos));
  assert.equal(manifest.files.length, 73);
});

test('every file is byte-identical to its archive A member, with the size and SHA-256 recorded', () => {
  const z = openZip(ARCHIVE_A);
  for (const f of manifest.files) {
    const bytes = readFileSync(join(DATA, f.path));
    assert.equal(bytes.length, f.bytes, f.path);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), f.sha256, f.path);
    assert.ok(bytes.equals(z.read(f.member)), `${f.path} equals ${f.member}`);
  }
});
