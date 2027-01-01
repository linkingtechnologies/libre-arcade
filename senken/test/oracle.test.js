// SPDX-License-Identifier: GPL-2.0-only
// The port has to say what the original said, byte for byte. The fixture holds
// the hashes of the original's transcripts (tools/oracle/run.sh, then
// tools/record.mjs); tools/compare.mjs shows where two of them part.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { play } from '../tools/transcript.mjs';
import { SCRIPTS, scriptOf } from '../tools/scripts.mjs';

const recorded = JSON.parse(readFileSync(new URL('fixtures/oracle.json', import.meta.url), 'utf8'));

test('every script and seed has a recorded transcript', () => {
  assert.deepEqual(Object.keys(recorded).sort(), SCRIPTS.flatMap((name) => [`${name} 1`, `${name} 2`]).sort());
});

for (const [key, expected] of Object.entries(recorded)) {
  const [name, seed] = key.split(' ');
  test(`same as the original: ${name}, seed ${seed}`, () => {
    const data = Buffer.from(play(Number(seed), scriptOf(name)), 'latin1');
    assert.equal(data.length, expected.bytes);
    assert.equal(createHash('sha256').update(data).digest('hex'), expected.sha256);
  });
}
