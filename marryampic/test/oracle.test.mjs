// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Replays the scripts recorded from the original program (tools/oracle.mjs record) and requires the same
// screen at every update and the same sounds at the same time. Needs no C++ compiler.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { digest, runScript } from "../tools/virtual.mjs";

const fixtures = JSON.parse(await readFile(new URL("fixtures.json", import.meta.url)));

for (const { name, events, setup, lines, sha256 } of fixtures) {
  test(`same as the original: ${name}`, async () => {
    const { log } = await runScript({ events, setup });
    assert.equal(log.length, lines);
    assert.equal(digest(log), sha256);
  });
}
