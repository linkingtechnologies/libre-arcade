// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The standalone map parser (public/src/maps.mjs): level order, lossless round trip, exact number conversion, and
// LEVEL-INVENTORY.csv.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { formatFixed, parseMap, parseMapList, scanHex, scanInt, serializeMap, strtof } from "../public/src/maps.mjs";
import { levelInventory } from "../tools/level-inventory.mjs";
import { ROOT } from "./parity-lib.mjs";

const EXPECTED_ORDER = [
  "start", "move", "wall", "push", "tear", "up", "jump", "loop", "wire", "cave", "bend", "wind", "roll", "tube", "car",
  "temple", "loop2", "cave2", "door", "winter", "fire", "infinity", "supermassive", "tech", "downfall",
].map((n) => `${n}.map`);

const list = parseMapList(readFileSync(join(ROOT, "public/maps/maps.list"), "latin1"));
const read = (n) => readFileSync(join(ROOT, "public/maps", n), "latin1");

test("maps.list names the 25 levels in the expected order", () => {
  assert.deepEqual(list, EXPECTED_ORDER);
});

test("the original game loads the levels in that order (evidence/game/levels, N key 24 times)", () => {
  const out = readFileSync(join(ROOT, "evidence/game/levels/stdout.txt"), "latin1");
  const loaded = [...out.matchAll(/Loaded from "maps\/([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(loaded, EXPECTED_ORDER);
});

test("every map parses, and serializeMap(parseMap(text)) gives back the same bytes", () => {
  for (const n of list) {
    const text = read(n);
    const map = parseMap(text);
    assert.equal(map.width, 1024, n);
    assert.equal(map.height, 768, n);
    assert.deepEqual(map.trailer, ["end"], n);
    assert.equal(map.links.length, map.objects.length, n);
    assert.equal(serializeMap(map), text, n);
  }
});

test("link point references stay inside their objects", () => {
  for (const n of list) {
    const map = parseMap(read(n));
    const k = map.objects.length;
    // Object number j is the j-th object after the list head; the file's first object is number k - 1.
    const pointsOf = (j) => map.objects[(k - 1 - j + k) % k].pts.length / 2;
    for (const section of map.links) {
      for (const l of section) {
        assert.ok(l.bo >= 0 && l.bo < k && l.eo >= 0 && l.eo < k, `${n}: object number`);
        assert.ok(l.bi < pointsOf(l.bo) && l.ei < pointsOf(l.eo), `${n}: point number`);
      }
    }
  }
});

test("strtof rounds decimal strings correctly to float32, ties to even", () => {
  assert.equal(strtof("0.1"), Math.fround(0.1));
  assert.equal(strtof("-0"), -0);
  assert.equal(strtof("16777217"), 16777216); // halfway between two floats, even wins
  assert.equal(strtof("16777219"), 16777220);
  assert.equal(strtof("1.00000005960464477539062500000001"), Math.fround(1 + 2 ** -23)); // just above a tie
  assert.equal(strtof("1.000000059604644775390625"), 1); // exact tie, even (1) wins
  assert.equal(strtof("1e-50"), 0);
  assert.equal(strtof("inf"), Infinity);
});

test("fscanf integer conversions", () => {
  assert.equal(scanInt("010"), 8);
  assert.equal(scanInt("0x1f"), 31);
  assert.equal(scanInt("-12"), -12);
  assert.equal(scanHex("00001000"), 0x1000);
  assert.equal(scanHex("ffffffff"), -1);
});

test("formatFixed is printf %.Nf of the exact binary value", () => {
  assert.equal(formatFixed(Math.fround(0.1), 8, 4), "0.10000000");
  assert.equal(formatFixed(0.5, 0), "0");
  assert.equal(formatFixed(1.5, 0), "2");
  assert.equal(formatFixed(0.125, 2), "0.12");
  assert.equal(formatFixed(-3, 2, 6), " -3.00");
});

test("docs/m1/LEVEL-INVENTORY.csv is what tools/level-inventory.mjs writes", () => {
  assert.equal(readFileSync(join(ROOT, "docs/m1/LEVEL-INVENTORY.csv"), "utf8"), levelInventory());
});
