// SPDX-License-Identifier: GPL-3.0-or-later
// The frozen original, the licences and the page as it ships.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import "../public/src/i18n.js";

const root = new URL("..", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const sha256 = (path) => createHash("sha256").update(readFileSync(new URL(path, root))).digest("hex");

test("the recovered archive is the published one", () => {
  assert.equal(
    sha256("reference/graphg-1.1a-src.tar.gz"),
    "0a516168bfe5c1ac07d291b4909acf4590dda6789e18ce28c8726a96320529a2",
  );
});

test("every file under reference/ is as recorded", () => {
  const lines = read("reference/SHA256SUMS").trim().split("\n");
  for (const line of lines) {
    const [hash, path] = line.split(/\s+\*?/);
    assert.equal(sha256(`reference/${path}`), hash, path);
  }
  const files = readdirSync(new URL("reference", root), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== "SHA256SUMS");
  assert.equal(files.length, lines.length, "a file under reference/ is not recorded");
});

test("the full GPL v3 text travels with the sources and with the game", () => {
  const original = read("reference/graphg-1.1a/COPYING");
  for (const path of ["LICENSE", "COPYING", "public/LICENSE.txt"]) assert.equal(read(path), original, path);
});

test("ported files keep the author's copyright and name their licence", () => {
  for (const name of ["graph", "generator", "ai", "rules", "match"]) {
    const source = read(`public/src/${name}.js`);
    assert.match(source, /SPDX-License-Identifier: GPL-3\.0-or-later/, name);
    assert.match(source, /Copyright 2001-2010 Mikhail Kryshen/, name);
  }
});

test("every file the page loads is there, and nothing remote but the analytics", () => {
  const html = read("public/index.html");
  const loaded = [...html.matchAll(/<(?:script|link|img)\b[^>]*?(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  const local = loaded.filter((url) => !/^(data:|\/\/|https?:)/.test(url));
  for (const url of local) assert.ok(existsSync(new URL(`public/${url}`, root)), url);
  // The private package ships without the analytics snippet, so none is fine.
  const remote = loaded.filter((url) => /^(\/\/|https?:)/.test(url));
  assert.deepEqual(remote.filter((url) => url !== "https://gc.zgo.at/count.js"), []);
  assert.doesNotMatch(read("public/style.css"), /@import|url\(/);
  for (const name of readdirSync(new URL("public/src", root))) {
    assert.doesNotMatch(read(`public/src/${name}`), /\bfetch\(|XMLHttpRequest|importScripts|https?:\/\/(?!www\.w3\.org)/, name);
  }
});

test("Italian and English have the same texts, and the page asks only for existing ones", () => {
  const { STRINGS, translate } = globalThis.GraphGame;
  assert.deepEqual(Object.keys(STRINGS.it).sort(), Object.keys(STRINGS.en).sort());
  const holes = (text) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const key of Object.keys(STRINGS.en)) assert.deepEqual(holes(STRINGS.it[key]), holes(STRINGS.en[key]), key);
  for (const [, key] of read("public/index.html").matchAll(/data-t="(\w+)"/g)) assert.ok(key in STRINGS.en, key);
  for (const [, key] of read("public/src/app.js").matchAll(/\bt\("(\w+)"/g)) assert.ok(key in STRINGS.en, key);
  assert.equal(translate("it", "wins", { name: "Ada" }), "Vince Ada");
});

test("the interface says nothing about milestones or laboratory work", () => {
  const { STRINGS } = globalThis.GraphGame;
  // The SVG path of the icon is full of "M3"-like commands: not text.
  const visible = JSON.stringify(STRINGS) + read("public/index.html").replace(/href="data:[^"]*"/g, "");
  assert.doesNotMatch(visible, /\bM[0-8]\b|milestone|release candidate|oracle|fixture|\bQA\b/i);
});
