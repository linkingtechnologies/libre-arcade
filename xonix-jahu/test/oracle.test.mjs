// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The fixtures are hashes of what the original C program printed for each
// scenario (tools/compare.mjs --write-fixtures): every drawing call and the
// state after every step. The port must still print the same.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SCENARIOS, makeScript, traceOf } from "../tools/scripts.mjs";

const fixtures = JSON.parse(readFileSync(new URL("./fixtures/oracle-traces.json", import.meta.url), "utf8"));
const sha = (lines) => createHash("sha256").update(lines.join("\n")).digest("hex");

for (const scenario of SCENARIOS) {
  test(`same as the original: ${scenario.name}`, () => {
    const expected = fixtures[scenario.name];
    const script = makeScript(scenario);
    assert.equal(sha(script), expected.script, "the input script changed: record the fixtures again");
    const trace = traceOf(script, scenario);
    assert.equal(trace.length, expected.lines);
    assert.equal(sha(trace), expected.sha256);
  });
}
