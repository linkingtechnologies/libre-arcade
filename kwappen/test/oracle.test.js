// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Replays 40 recorded games: each answer must have the hash of the one the
// original C++ code gave (tools/compare.mjs --record). No compiler needed.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { digest } from '../tools/digest.mjs';
import { createSession } from '../tools/session.mjs';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/oracle.json', import.meta.url)));

test('the port answers as the original did', () => {
  const session = createSession();
  assert.equal(fixture.commands.length, fixture.expected.length);
  assert.ok(fixture.commands.length > 1000);
  fixture.commands.forEach((command, i) => {
    assert.equal(digest(session.run(command)), fixture.expected[i], `command ${i}: ${command}`);
  });
});

test('reference/ is as it was taken from the archive', () => {
  const sums = readFileSync(new URL('../reference/SHA256SUMS', import.meta.url), 'utf8').trim().split('\n');
  assert.equal(sums.length, 12);
  for (const line of sums) {
    const [hash, name] = line.split(/\s+\*?/);
    const file = readFileSync(new URL(`../reference/${name.replace('./', '')}`, import.meta.url));
    assert.equal(createHash('sha256').update(file).digest('hex'), hash, name);
  }
});
