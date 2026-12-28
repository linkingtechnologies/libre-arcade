// SPDX-License-Identifier: GPL-3.0-only
// reference/ is untouched, what tools/m1/release.mjs builds from it is the released game, and public/src/data.js comes from it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { releaseImage, RELEASE_SHA256 } from '../tools/m1/release.mjs';
import { dataModule } from '../tools/extract-data.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

test('the reference files are the upstream ones, byte for byte', () => {
  const reference = path.join(root, 'reference');
  const listed = readFileSync(path.join(reference, 'SHA256SUMS.txt'), 'utf8').trim().split('\n').map((line) => line.split('  '));
  for (const [hash, name] of listed) assert.equal(sha256(readFileSync(path.join(reference, name))), hash, name);
  const present = readdirSync(reference, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile()).map((e) => path.relative(reference, path.join(e.parentPath, e.name)).replaceAll('\\', '/'))
    .filter((name) => name !== 'SHA256SUMS.txt' && name !== 'README.md'); // the two files added here, at the top
  assert.deepEqual(present.sort(), listed.map(([, name]) => name).sort());
});

test('the rebuilt game is the released disc binary, &1400-&2FFF', () => {
  assert.equal(sha256(releaseImage().subarray(0x1400, 0x3000)), RELEASE_SHA256);
});

test('public/src/data.js is what tools/extract-data.mjs writes', () => {
  assert.equal(readFileSync(path.join(root, 'public/src/data.js'), 'utf8').replace(/\r\n/g, '\n'), dataModule());
});
