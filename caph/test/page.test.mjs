// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The playable page (public/index.html, public/src/app.mjs): what it loads exists, its buttons send keys the game
// knows, the only remote address it loads is the collection's analytics, the credits link back to the original and
// to Libre Arcade, and the pictures it ships are the release's own.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { SDLK } from "../public/src/game.mjs";
import { LANGS, TEXT, pickLanguage } from "../public/src/i18n.mjs";
import { ROOT } from "./parity-lib.mjs";

const html = readFileSync(join(ROOT, "public/index.html"), "utf8");
const app = readFileSync(join(ROOT, "public/src/app.mjs"), "utf8");

test("the page sits at the root of public/ and loads the game module", () => {
  assert.match(html, /<script type="module" src="src\/app\.mjs"><\/script>/);
  assert.match(html, /<canvas id="screen" width="1024" height="768"/);
  for (const src of [...html.matchAll(/(?:src|href)="(?!\/\/)([^"#:]+)"/g)].map((m) => m[1])) {
    assert.ok(existsSync(join(ROOT, "public", src)), `public/${src} exists`);
  }
});

test("every file the app fetches is in public/", () => {
  for (const f of ["maps/maps.list", "img/paper.png", "img/brush.png"]) {
    assert.ok(app.includes(`"${f}"`), `app.mjs fetches ${f}`);
    assert.ok(existsSync(join(ROOT, "public", f)), `public/${f} exists`);
  }
  const list = readFileSync(join(ROOT, "public/maps/maps.list"), "latin1").split(/\s+/).filter(Boolean);
  for (const name of list) assert.ok(existsSync(join(ROOT, "public/maps", name)), `public/maps/${name}`);
});

test("the GoatCounter snippet is the only remote address loaded, just before </body>", () => {
  const snippet = '<script data-goatcounter="https://grugnetto.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>';
  assert.ok(html.includes(`${snippet}\n</body>`));
  // links the player can follow are not loads: take them out, then nothing remote may remain but the analytics
  const loaded = html.replace(/<a href="https:\/\/[^"]+" target="_blank" rel="noopener noreferrer">/g, "<a>");
  const remote = [...loaded.matchAll(/(?:https?:)?\/\/[a-z0-9.-]+/gi)].map((m) => m[0].replace(/^https?:/, ""));
  assert.deepEqual([...new Set(remote)].sort(), ["//gc.zgo.at", "//grugnetto.goatcounter.com"]);
  for (const f of readdirSync(join(ROOT, "public/src"))) {
    assert.doesNotMatch(readFileSync(join(ROOT, "public/src", f), "utf8"), /https?:\/\/(?!www\.gnu\.org)/, f);
  }
});

test("the credits name the author and link to the original and to Libre Arcade", () => {
  const credits = html.match(/<dialog id="credits"[\s\S]*?<\/dialog>/)?.[0] ?? "";
  for (const lang of LANGS) {
    const block = credits.match(new RegExp(`<div data-lang="${lang}"[\\s\\S]*?</div>`))?.[0] ?? "";
    assert.match(block, /Roman Belov/, lang);
    const links = [...block.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(links, ["https://sourceforge.net/projects/caphgame/",
      "https://linkingtechnologies.github.io/libre-arcade/", "https://github.com/linkingtechnologies/libre-arcade"], lang);
  }
  assert.match(app, /getElementById\("credits-open"\)/);
});

test("the page speaks English and Italian, with the same words in both", () => {
  assert.deepEqual(Object.keys(TEXT), LANGS);
  assert.deepEqual(Object.keys(TEXT.it).sort(), Object.keys(TEXT.en).sort());
  for (const [lang, t] of Object.entries(TEXT)) {
    for (const [k, v] of Object.entries(t)) assert.ok(typeof v === "string" && v.length > 0, `${lang}.${k}`);
  }
  // every key the page asks for exists
  for (const m of html.matchAll(/data-i18n(?:-title|-aria)?="([^"]+)"/g)) assert.ok(m[1] in TEXT.en, m[1]);
  // the help and the credits are written in both languages, the Italian one hidden until chosen
  for (const id of ["help", "credits"]) {
    const dialog = html.match(new RegExp(`<dialog id="${id}"[\\s\\S]*?</dialog>`))?.[0] ?? "";
    assert.match(dialog, /<div data-lang="en" lang="en">/, id);
    assert.match(dialog, /<div data-lang="it" lang="it" hidden>/, id);
  }
  assert.match(html, /<button type="button" id="lang-toggle"/);
});

test("the language is the stored choice, else the browser's, else English", () => {
  assert.equal(pickLanguage("it", ["en-US"]), "it");
  assert.equal(pickLanguage("en", ["it-IT"]), "en");
  assert.equal(pickLanguage(null, ["it-IT", "en"]), "it");
  assert.equal(pickLanguage(null, ["de-DE", "it"]), "it");
  assert.equal(pickLanguage("fr", ["fr-FR"]), "en");
  assert.equal(pickLanguage(null, undefined), "en");
});

test("every on-screen button sends a key the game handles", () => {
  const keys = [...html.matchAll(/data-key="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(keys.length >= 20);
  const sym = { 1: "n1", 2: "n2", 3: "n3", 4: "n4", 5: "n5" };
  for (const k of keys) {
    assert.ok(SDLK[sym[k] ?? k] !== undefined, `SDLK has ${k}`);
    assert.match(app, new RegExp(`\\b${k}: SDLK\\.${sym[k] ?? k}\\b`), `app.mjs maps ${k}`);
  }
  // the README's game keys, all reachable without a keyboard
  for (const k of ["a", "s", "b", "d", "t", "r", "n", "m", "u", "p"]) assert.ok(keys.includes(k), `button for ${k}`);
});

test("public/img holds the release's own pictures, byte for byte", () => {
  for (const f of ["paper.png", "brush.png", "icon.png"]) {
    const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
    assert.equal(sha(join(ROOT, "public/img", f)), sha(join(ROOT, "reference/caph-1.1/share/caph", f)), f);
  }
});
