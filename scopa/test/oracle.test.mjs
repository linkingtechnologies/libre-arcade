// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

// Replays the matches whose transcript the original routines produced (see
// tools/oracle). Only digests are kept, so this needs neither Inform nor Frotz.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { trace } from "../tools/oracle/trace.mjs";

const fixture = JSON.parse(readFileSync(new URL("oracle-fixture.json", import.meta.url), "utf8"));

for (const { seed, rounds, tokens, sha256 } of fixture) {
  test(`same transcript as the original, seed ${seed}, ${rounds} rounds`, () => {
    const { output } = trace(seed, rounds);
    assert.equal(output.length, tokens);
    assert.equal(createHash("sha256").update(output.join(" ")).digest("hex"), sha256);
  });
}
