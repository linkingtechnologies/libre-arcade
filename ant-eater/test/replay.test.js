// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The port against what the cartridge did in the reference machine. Each fixture holds the input, the
// random numbers and collisions the cartridge met, every write it made to the sound chip, a checksum
// of its memory at every checkpoint and of the picture at some of them (tools/lockstep.mjs).
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { replay, Divergence } from '../tools/replay.mjs';

const directory = new URL('./fixtures/', import.meta.url);
const load = (file) => JSON.parse(gunzipSync(readFileSync(new URL(file, directory))));
const files = readdirSync(directory).filter((f) => f.endsWith('.json.gz'));

test('there are fixtures for every scenario', async () => {
  const { SCENARIOS } = await import('../tools/scenarios.mjs');
  assert.deepEqual(files.map((f) => f.replace('.json.gz', '')).sort(), Object.keys(SCENARIOS).sort());
});

for (const file of files) {
  const fixture = load(file);
  test(`${fixture.name}: ${fixture.checkpoints} checkpoints, ${fixture.sounds} sound writes, ${fixture.pictures} pictures`, () => {
    const result = replay(fixture.tape);
    assert.deepEqual(result, { checkpoints: fixture.checkpoints, sounds: fixture.sounds, pictures: fixture.pictures });
    assert.ok(result.pictures > 100);
  });
}

test('the comparison notices a change: a random number, a checksum of the memory, of a picture, a sound', () => {
  const { tape } = load('demonstration.json.gz');
  const broken = (find, change) => {
    const copy = structuredClone(tape);
    change(copy[copy.findIndex(find)]);
    assert.throws(() => replay(copy), Divergence);
  };
  broken((i) => i[0] === 'c' && i[1] === 'MAINLOOP', (i) => { i[2] ^= 1; });
  broken((i) => i[0] === 'c' && i.length > 3, (i) => { i[3] ^= 1; });
  broken((i) => i[0] === 'a', (i) => { i[2] ^= 1; });
  broken((i) => i[0] === 'r', (i) => { i[1] ^= 1; });
});

test('the levels are finished, eggs explode, rocks fall, anteaters die, games end, in the fixtures', () => {
  const seen = new Set();
  for (const file of files) for (const name of Object.keys(load(file).count)) seen.add(name);
  for (const name of ['SETDONE', 'EGSPLOSION', 'RFALL', 'DEDEAT', 'ANTDEAD', 'GAMEOVER', 'TITLE2', 'DEMSTART']) assert.ok(seen.has(name), name);
});
