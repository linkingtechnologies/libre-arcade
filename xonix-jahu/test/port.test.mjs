// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createRandom } from "../public/src/glibc-random.js";
import { LOGO } from "../public/src/logo.js";
import { createScreen } from "../public/src/screen.js";

test("random() gives glibc's sequence for seed 1", () => {
  const { random } = createRandom();
  assert.deepEqual(
    Array.from({ length: 5 }, random),
    [1804289383, 846930886, 1681692777, 1714636915, 1957747793],
  );
});

test("the archives in reference/ are untouched", () => {
  const root = new URL("../", import.meta.url);
  const list = readFileSync(new URL("docs/checksums.sha256", root), "utf8").trim().split("\n");
  assert.equal(list.length, 8);
  for (const line of list) {
    const [sum, file] = line.split(/\s+/);
    assert.equal(createHash("sha256").update(readFileSync(new URL(file, root))).digest("hex"), sum, file);
  }
});

test("the title logo is 40 x 14", () => {
  assert.equal(LOGO.length, 14);
  for (const row of LOGO) assert.match(row, /^[012]{40}$/);
});

test("drawing outside the window is clipped", () => {
  const screen = createScreen(0, 8, 8);
  screen.fillRectangle(1, -4, -4, 100, 6);
  assert.equal(screen.pixels.reduce((a, b) => a + b, 0), 16);
});
