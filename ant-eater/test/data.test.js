// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The port's tables against the original sources, assembled here. Tables that have no label in the
// sources (the character sets, the display lists, the demonstration) are binary files of the
// development disk and are not covered.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { assemble } from '../tools/m0/lib/asm.mjs';
import * as D from '../public/src/data.js';

const source = (name) => readFileSync(new URL(`../reference/edfries-anteater/${name.toLowerCase()}`, import.meta.url), 'latin1');
const edits = JSON.parse(readFileSync(new URL('../tools/m0/cartridge-edits.json', import.meta.url), 'utf8'));

test('every table with a label in the sources has the bytes the sources assemble to', () => {
  const builds = [assemble(source, 'dspant.src', [], edits), assemble(source, 'title.src'), assemble(source, 'datant.src')];
  const checked = [];
  for (const [name, bytes] of Object.entries(D)) {
    const label = name === 'TITLELIST' ? 'DLIST' : name;
    const build = builds.find((b) => b.sym.has(label) && b.mem.has(b.sym.get(label)));
    if (!(bytes instanceof Uint8Array) || !build || name === 'NOTES_ADDRESS') continue;
    const at = build.sym.get(label);
    assert.deepEqual([...bytes], Array.from({ length: bytes.length }, (_, i) => build.mem.get(at + i)), name);
    checked.push(name);
  }
  assert.ok(checked.length >= 35, `${checked.length}: ${checked.join(' ')}`);
});
