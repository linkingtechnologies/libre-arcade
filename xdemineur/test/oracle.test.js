// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The port against answers recorded from the original C code
// (node tools/compare.mjs --record).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSession } from '../tools/session.mjs';
import { digest } from '../tools/digest.mjs';

test('same state after every command as the patched 2.1.1', () => {
  const { commands, expected } = JSON.parse(readFileSync(new URL('./fixtures/oracle.json', import.meta.url), 'utf8'));
  assert.equal(commands.length, expected.length);
  assert.ok(commands.length > 1000);
  const session = createSession();
  commands.forEach((command, i) => {
    assert.equal(digest(session.send(command)), expected[i], `command ${i}: ${command}`);
  });
});
