// SPDX-License-Identifier: MIT
// Dev tooling only. Checks that the vendored game is upstream's, that the
// replacement synth.js is not upstream's, and that the toolbar page, its
// translations and the licensing files are in place.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
// Git may convert line endings on checkout; upstream's blobs are LF.
const lf = (text) => text.replace(/\r\n/g, "\n");
const sha256 = (text) => createHash("sha256").update(lf(text), "utf8").digest("hex");

async function manifest() {
  return (await read("specs/upstream.sha256"))
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const [hash, file] = line.split(/\s+/);
      return { hash, file };
    });
}

async function gameText() {
  const context = vm.createContext({});
  vm.runInContext(await read("public/original/levels.js"), context);
  return { levelNames: context.levelNames, tutorials: context.tutorials };
}

async function i18n() {
  const context = vm.createContext({ globalThis: {} });
  context.globalThis = context;
  vm.runInContext(await read("public/src/i18n.js"), context);
  return context.RVI18N;
}

test("every vendored file but synth.js is byte for byte upstream's", async () => {
  const entries = await manifest();
  assert.ok(entries.length >= 25, "manifest lists the vendored files");
  for (const { hash, file } of entries) {
    if (file === "synth.js") continue;
    assert.equal(sha256(await read(`public/original/${file}`)), hash, file);
  }
});

test("synth.js is the replacement, not upstream's voice", async () => {
  const upstream = (await manifest()).find((e) => e.file === "synth.js");
  const source = await read("public/original/synth.js");
  assert.notEqual(sha256(source), upstream.hash);
  assert.doesNotMatch(source, /function (grad|noise)\b/);
  assert.match(source, /written from scratch/);
});

test("synth.js renders every note music.js asks for, quietly and without a click", async () => {
  const synth = new Function(`${await read("public/original/synth.js")}; return synth`)();
  for (const note of [36, 60, 95]) {
    const w = 2 * Math.PI * 440 * Math.pow(2, (note - 69) / 12);
    let peak = 0;
    for (let i = 0; i < 44100; i += 7) peak = Math.max(peak, Math.abs(synth(w, i / 44100)));
    assert.ok(peak > 0.5 && peak < 3, `note ${note} peak ${peak}`);
    assert.ok(Math.abs(synth(w, 0)) < 1e-9, `note ${note} starts silent`);
    assert.ok(Math.abs(synth(w, 44099 / 44100)) < 0.01, `note ${note} ends silent`);
  }
});

test("the toolbar page frames the game and loads nothing remote but GoatCounter", async () => {
  const html = await read("public/index.html");
  assert.match(html, /<title>Reversed<\/title>/);
  assert.match(html, /<iframe id="game" src="original\/index.html"/);
  const remote = [...html.matchAll(/\b(?:src|href)="((?:https?:)?\/\/[^"]+)"/g)].map((m) => m[1]);
  const allowed = [
    "https://gc.zgo.at/count.js",
    "https://github.com/mvasilkov/reversed-js13k",
    "https://linkingtechnologies.github.io/libre-arcade/",
  ];
  assert.deepEqual(remote.filter((url) => !allowed.includes(url)), []);
  assert.match(html, /<script data-goatcounter="https:\/\/grugnetto\.goatcounter\.com\/count" async src="https:\/\/gc\.zgo\.at\/count\.js"><\/script>\s*<\/body>/);
  for (const file of ["index.html", "util.css", "ascii.css", "title.css"]) {
    assert.doesNotMatch(await read(`public/original/${file}`), /(?:src|href)=["']?(?:https?:)?\/\//, file);
  }
});

test("English and Italian have the same interface keys, none empty", async () => {
  const { en, it } = await i18n();
  for (const key of Object.keys(en)) {
    assert.equal(typeof it[key], "string", `it.${key}`);
    assert.ok(en[key].trim() && it[key].trim(), key);
  }
  const html = await read("public/index.html");
  for (const [, key] of html.matchAll(/data-i18n(?:-aria)?="([^"]+)"/g)) assert.ok(en[key], `en.${key}`);
});

test("the Italian game text follows levels.js entry by entry", async () => {
  const { it } = await i18n();
  const upstream = await gameText();
  for (const list of ["levelNames", "tutorials"]) {
    assert.equal(it[list].length, upstream[list].length, list);
    upstream[list].forEach((text, i) => assert.equal(Boolean(it[list][i]), Boolean(text), `${list}[${i}]`));
  }
  assert.equal(it.ending.length, 4);
  for (const key of ["newGameButton", "starring", "hero", "musicLabel", "protip"]) assert.ok(it[key], key);
});

test("menu.js matches the ending lines and tip prefix upstream paints", async () => {
  const menu = await read("public/src/menu.js");
  const ending = await read("public/original/paint-ending.js");
  const painted = [...ending.matchAll(/fillText\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'"));
  assert.equal(painted.length, 4);
  for (const line of painted) assert.ok(menu.includes(JSON.stringify(line)) || menu.includes(`'${line}'`), line);
  assert.match(await read("public/original/paint.js"), /paintTextBlob\('PROTIP: ' \+ tutorials\[n\]/);
  assert.match(menu, /const PROTIP = 'PROTIP: ';/);
});

test("licenses and credits are in place", async () => {
  assert.equal(lf(await read("public/LICENSE")), lf(await read("public/original/LICENSE")));
  assert.match(await read("public/LICENSE"), /Copyright \(c\) 2015 Mark Vasilkov/);
  const apache = await read("public/LICENSE-jsfxr-Apache-2.0.txt");
  assert.match(apache, /Apache License\s+Version 2\.0, January 2004/);
  assert.match(apache, /END OF TERMS AND CONDITIONS/);
  const credits = await read("public/CREDITS.md");
  for (const needle of ["Mark Vasilkov", "62d6d7349ee3e210e4a82b7cf5640ee9e8aba945", "jsfxr", "Markus Neubrand", "Joshua Koo", "synth.js"]) {
    assert.ok(credits.includes(needle), needle);
  }
  assert.match(await read("README.md"), /\*\*\[▶ Play here\]\(https:\/\/linkingtechnologies\.github\.io\/libre-arcade\/reversed\/public\/index\.html\)\*\*/);
});
