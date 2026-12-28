// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { cardSrc, DECK_NAMES } from "../public/src/decks.js";
import { cardSvgs } from "../tools/cards/extract.mjs";

const root = new URL("../public/", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("the cards are exactly those decoded from milcards.h", async () => {
  const svgs = await cardSvgs();
  assert.equal(svgs.length, 41);
  for (const [number, svg] of svgs.entries()) {
    assert.equal((await read(`assets/milanese/${number}.svg`)).replace(/\r\n/g, "\n"), svg, `${number}.svg`);
  }
});

test("every deck has its 40 cards and a back", async () => {
  for (const deck of DECK_NAMES) {
    for (let card = 0; card <= 40; card++) {
      assert.ok((await readFile(new URL(cardSrc(deck, card), root))).length > 100, cardSrc(deck, card));
    }
  }
});

test("nothing is loaded from elsewhere, apart from the visit counter", async () => {
  const files = (await readdir(root, { recursive: true })).filter((f) => /\.(html|js|css)$/.test(f));
  const remote = [];
  for (const file of files) {
    for (const [url] of (await read(file.replaceAll("\\", "/"))).matchAll(/(?:https?:)?\/\/[\w.-]+\.[a-z]{2,}[^\s"')]*/g)) {
      remote.push(new URL(url, "https://local.invalid").host);
    }
  }
  // GoatCounter, and plain links: the arcade, the original and the card sources.
  assert.deepEqual([...new Set(remote)].sort(), [
    "commons.wikimedia.org", "creativecommons.org", "gc.zgo.at", "grugnetto.goatcounter.com", "ifarchive.org",
    "linkingtechnologies.github.io",
  ]);
  assert.match(await read("index.html"), /data-goatcounter="https:\/\/grugnetto\.goatcounter\.com\/count" async src="https:\/\/gc\.zgo\.at\/count\.js"/);
});

test("every string the page asks for exists", async () => {
  const { STRINGS } = await import("../public/src/i18n.js");
  const html = await read("index.html");
  for (const [, key] of html.matchAll(/data-i18n(?:-list)?="(\w+)"/g)) assert.ok(key in STRINGS.en, key);
});

test("the card photos are the ones recorded", async () => {
  const reference = new URL("../reference/", import.meta.url);
  const sums = (await readFile(new URL("SHA256SUMS", reference), "utf8")).split("\n").filter((l) => l.includes("decks/"));
  assert.equal(sums.length, 5);
  for (const line of sums) {
    const [, hash, path] = line.match(/^(\w{64}) [ *](.+?)\r?$/);
    assert.equal(createHash("sha256").update(await readFile(new URL(path, reference))).digest("hex"), hash, path);
  }
});
