// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The committed reference material is the recovered original, unmodified (docs/m1/SOURCE-MANIFEST.json), and the files the
// translation uses are exact copies of it.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { ROOT } from "./parity-lib.mjs";

const sha256 = (p) => createHash("sha256").update(readFileSync(join(ROOT, p))).digest("hex");
const manifest = JSON.parse(readFileSync(join(ROOT, "docs/m1/SOURCE-MANIFEST.json"), "utf8"));

test("the release tarball has the published size and hashes", () => {
  const buf = readFileSync(join(ROOT, "reference/caph-1.1.tar.bz2"));
  assert.equal(buf.length, 685093);
  assert.equal(createHash("sha256").update(buf).digest("hex"), "6415970e7d32aefc6da2740f931052be8741d3f6663910a36962400b7b9a7ae8");
  assert.equal(createHash("md5").update(buf).digest("hex"), "dbc2cfbb5cd98a77c5b731515d3a77b9");
});

test("every committed reference file matches SOURCE-MANIFEST.json", () => {
  for (const f of manifest.committed_files) assert.equal(sha256(f.path), f.sha256, f.path);
});

test("the extracted release tree matches SOURCE-MANIFEST.json, file for file", () => {
  const listed = new Map(manifest.extracted_tree.map((f) => [f.path, f.sha256]));
  const walk = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
  const found = walk("reference/caph-1.1");
  assert.deepEqual(found.sort(), [...listed.keys()].sort());
  for (const p of found) assert.equal(sha256(p), listed.get(p), p);
});

test("public/maps holds exact copies of the release's maps and level list", () => {
  const src = "reference/caph-1.1/share/caph/maps";
  const names = readdirSync(join(ROOT, src)).sort();
  assert.equal(names.length, 26);
  assert.deepEqual(readdirSync(join(ROOT, "public/maps")).sort(), names);
  for (const n of names) assert.equal(sha256(`public/maps/${n}`), sha256(`${src}/${n}`), n);
});

test("LICENSE is the release's own COPYING, unchanged", () => {
  assert.equal(sha256("LICENSE"), sha256("reference/caph-1.1/doc/caph/COPYING"));
});

test("local-only archives, when present, match their recorded hashes", () => {
  for (const f of manifest.local_only_files) {
    if (existsSync(join(ROOT, f.path))) assert.equal(sha256(f.path), f.sha256, f.path);
  }
});

test("docs/m1/LICENSE-INVENTORY.csv is what tools/license-inventory.mjs writes", async () => {
  const { licenseInventory } = await import("../tools/license-inventory.mjs");
  assert.equal(readFileSync(join(ROOT, "docs/m1/LICENSE-INVENTORY.csv"), "utf8"), licenseInventory());
});
