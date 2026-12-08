// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The two C library generators. GlibcRandom is also checked against the native harness for several seeds by
// scenario 14-rand-probe (test/parity-core.test.mjs); these are the published first values of each generator.

import assert from "node:assert/strict";
import test from "node:test";
import { GlibcRandom, MsvcrtRandom } from "../public/src/rand.mjs";

const draw = (rng, n) => Array.from({ length: n }, () => rng.rand());

test("glibc rand() after srand(1)", () => {
  assert.deepEqual(draw(new GlibcRandom(1), 5), [1804289383, 846930886, 1681692777, 1714636915, 1957747793]);
});

test("glibc srand(0) behaves as srand(1)", () => {
  assert.deepEqual(draw(new GlibcRandom(0), 8), draw(new GlibcRandom(1), 8));
});

test("msvcrt rand() after srand(1)", () => {
  assert.deepEqual(draw(new MsvcrtRandom(1), 5), [41, 18467, 6334, 26500, 19169]);
});
