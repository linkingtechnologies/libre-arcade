// SPDX-License-Identifier: GPL-3.0-or-later
// Dev tooling only. The vendored game is the authors' code byte for byte,
// game.html differs from the original page only as documented, the levels
// are the original ones, and the licensing files are in place.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { loadLevels } from "../tools/m0/levels.mjs";
import { deriveEditor } from "../tools/m4/editor-fixed.mjs";

const root = new URL("../", import.meta.url);
const bytes = (path) => readFile(new URL(path, root));
const text = async (path) => (await bytes(path)).toString("utf8");
const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

async function list(path, prefix = "") {
  return (await text(path)).split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const [hash, file] = line.split(/\s+\*?/);
      return { hash, file: file.replace(prefix, "") };
    });
}

test("every vendored file is byte for byte the authors' (LF blobs, no conversion)", async () => {
  const entries = await list("specs/upstream.sha256");
  assert.equal(entries.length, 23);
  for (const { hash, file } of entries) {
    assert.equal(sha256(await bytes(`public/original/${file}`)), hash, file);
  }
});

test("specs/upstream.sha256 agrees with the M0 evidence store", async () => {
  const sums = await list("reference/onoff/SHA256SUMS", "./original-source/js13k-2018-cb1e2e4/");
  const byFile = new Map(sums.map((e) => [e.file, e.hash]));
  for (const { hash, file } of await list("specs/upstream.sha256")) {
    assert.equal(byFile.get(file), hash, file);
  }
});

test("game.html is the original index.html with exactly the documented changes", async () => {
  const original = await text("public/original/index.html");
  const game = await text("public/game.html");
  const expected = original
    .replace(`  <link rel="stylesheet" href="styles.css">\n`,
      `  <!-- Libre Arcade: original/index.html with its two paths moved under original/, an import map that swaps the level editor for its derived copy (src/editor-fixed.js), and four scripts loaded first: the 60 Hz step (src/fixed-step.js), the random-level draws (src/draws.js), the gamepad stand-in and menu buttons (src/pad.js) and the audio unlock (src/audio-unlock.js). Nothing else differs; see specs/design.md. -->\n  <link rel="stylesheet" href="original/styles.css">\n`)
    .replace(`  <script src="index.js" type="module" defer></script>\n`,
      `  <script src="src/fixed-step.js"></script>\n  <script src="src/draws.js"></script>\n  <script src="src/pad.js"></script>\n  <script src="src/audio-unlock.js"></script>\n  <script type="importmap">{"imports": {"./original/src/editor.js": "./src/editor-fixed.js"}}</script>\n  <script src="original/index.js" type="module" defer></script>\n`);
  assert.notEqual(expected, original);
  assert.equal(game.replace(/\r\n/g, "\n"), expected);
});

test("in the original game only levels.js calls Math.random (what src/draws.js relies on)", async () => {
  const calls = [];
  for (const { file } of await list("specs/upstream.sha256")) {
    if (!/\.(js|html)$/.test(file)) continue;
    const count = ((await text(`public/original/${file}`)).match(/Math\.random/g) || []).length;
    if (count) calls.push([file, count]);
  }
  assert.deepEqual(calls, [["src/levels.js", 1]]);
});

test("the 25 levels are the original ones", async () => {
  const csv = (await text("docs/m0/LEVEL-INVENTORY.csv")).trim().split(/\r?\n/).slice(1).map((l) => l.split(","));
  assert.equal(csv.length, 25);
  const levels = loadLevels(1);
  assert.equal(levels.length, 25);
  for (const row of csv) {
    if (row[10] === "varies") continue;
    const hash = sha256(Buffer.from(JSON.stringify(levels[Number(row[0]) - 1]))).slice(0, 16);
    assert.equal(hash, row[10], `level ${row[0]}`);
  }
});

test("licenses: the authors' MIT, TinyMusic's MIT and the GPL for the additions", async () => {
  const mit = await text("public/LICENSE");
  assert.equal(mit, await text("public/original/LICENSE"));
  assert.match(mit, /Copyright \(c\) 2018 Daniel Marino and Brad Dunbar/);
  const tiny = await text("public/LICENSE-TinyMusic-MIT.txt");
  assert.equal(tiny, await text("reference/onoff/provenance/tinymusic-ebc559c/LICENSE"));
  assert.match(tiny, /Copyright \(c\) 2014 Kevin Ennis/);
  const gpl = await text("LICENSE");
  assert.match(gpl, /GNU GENERAL PUBLIC LICENSE\s+Version 3, 29 June 2007/);
  assert.ok(gpl.split(/\r?\n/).length > 600, "full GPL text");
  for (const file of ["public/src/fixed-step.js", "public/src/draws.js", "public/src/pad.js", "public/src/audio-unlock.js", "public/src/touch.js", "public/src/menu.js", "public/src/i18n.js", "public/src/menu.css", "public/src/level-file.js", "public/src/editor-touch.js", "public/src/editor-tools.js"]) {
    assert.match(await text(file), /SPDX-License-Identifier: GPL-3\.0-or-later/, file);
  }
});

test("the toolbar page frames game.html and loads nothing remote but GoatCounter", async () => {
  const html = await text("public/index.html");
  assert.match(html, /<title>ONOFF<\/title>/);
  assert.match(html, /<iframe id="game" src="game\.html"/);
  assert.match(html, /<script data-goatcounter="https:\/\/grugnetto\.goatcounter\.com\/count" async src="https:\/\/gc\.zgo\.at\/count\.js"><\/script>\s*<\/body>/);
  const remote = [...html.matchAll(/\b(?:src|href)="((?:https?:)?\/\/[^"]+)"/g)].map((m) => m[1]);
  const allowed = ["https://gc.zgo.at/count.js", "https://github.com/starzonmyarmz/js13k-2018", "https://linkingtechnologies.github.io/libre-arcade/"];
  assert.deepEqual(remote.filter((url) => !allowed.includes(url)), []);
  const game = await text("public/game.html");
  assert.doesNotMatch(game, /goatcounter|https?:\/\//, "nothing remote inside the game page");
});

test("every interface string exists in English and Italian", async () => {
  const context = vm.createContext({});
  context.globalThis = context;
  vm.runInContext(await text("public/src/i18n.js"), context);
  const { en, it } = context.ONI18N;
  assert.deepEqual(Object.keys(it).sort(), Object.keys(en).sort());
  for (const [key, value] of Object.entries(it)) assert.ok(value.trim(), `it.${key}`);
  const html = await text("public/index.html");
  for (const [, key] of html.matchAll(/data-i18n(?:-aria)?="([^"]+)"/g)) assert.ok(key in en, key);
});

test("src/editor-fixed.js is the authors' editor with only the documented lines changed (D3)", async () => {
  const original = await text("public/original/src/editor.js");
  const derived = await text("public/src/editor-fixed.js");
  assert.equal(derived, deriveEditor(original), "regenerate it with node tools/m4/editor-fixed.mjs");
  assert.ok(derived.startsWith("// SPDX-License-Identifier: MIT\n"));
  // The lines of the copy that the original does not have, after the 9-line header.
  const had = new Set(original.split("\n"));
  const added = derived.split("\n").slice(9).filter((line) => !had.has(line));
  assert.equal(added.length, 10, "seven imports, the two removal lines, the registration");
  assert.ok(added.slice(0, 7).every((line) => /from '\.\.\/original\/src\/\w+\.js'/.test(line)));
  assert.deepEqual(added.slice(7).map((line) => line.trim()).sort(), [
    "this.bars = this.bars.filter((other) => other !== bar)",
    "this.spikes = this.spikes.filter((other) => other !== spike)",
    "window.LibreArcade = Object.assign(window.LibreArcade || {}, {editor: this})",
  ].sort());
  // and the original has exactly those lines the copy dropped
  const kept = new Set(derived.split("\n"));
  const dropped = original.split("\n").filter((line) => !kept.has(line));
  assert.equal(dropped.length, 9, "seven imports and the two === lines");
});

test("level-file.js accepts what the editor exports and refuses what it cannot load", async () => {
  const context = { URL, URLSearchParams };
  vm.runInNewContext(await text("public/src/level-file.js"), context);
  const { parse, check, shareLink } = context.ONLevelFile;
  const sample = '[[100,300],[500,300],[[84,361,362,48,1]],[[446,401,176,8,1,"up"]]]';
  assert.equal(parse(sample).ok, true);
  assert.equal(parse(sample.replace("362,48,1", "362,48,true")).ok, true, "true and false are layers too");
  assert.equal(parse("[[1,2],[3,4],[],[]]").ok, true, "an empty level");
  for (const [text, problem, n] of [
    ["", "json"], ["nope", "json"], ["{}", "shape"], ["[1,2,3,4]", "guy"], ["[[1,2],[3],[],[]]", "goal"],
    ["[[1,2],[3,4],[[0,0,1,1]],[]]", "bar", 1], ["[[1,2],[3,4],[[0,0,-1,1,1]],[]]", "bar", 1],
    ['[[1,2],[3,4],[],[[0,0,16,8,1,"x"]]]', "spike", 1], ["[[1,2],[3,4],[],[[0,0,16,8,2,\"up\"]]]", "spike", 1],
    ["[[1,2],[3,4],[[0,0,\"1\",1,1]],[]]", "bar", 1], ["[[1,2],[3,4],[[0,0,1e9,1,1]],[]]", "bar", 1],
  ]) {
    const r = parse(text);
    assert.deepEqual([r.ok, r.problem, r.n], [false, problem, n], text);
  }
  assert.equal(parse("x".repeat(70000)).problem, "big");
  assert.equal(check(JSON.parse(sample)).ok, true);
  const link = shareLink("http://example.test/arcade/onoff/public/index.html?seed=3#x", sample);
  assert.equal(new URL(link).searchParams.get("level"), sample);
  assert.equal(new URL(link).search, `?${new URLSearchParams({ level: sample })}`);
  assert.equal(new URL(link).hash, "");
});
