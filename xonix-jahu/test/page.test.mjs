// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { isKnown, translate, UI } from "../public/src/i18n.js";
import { createScreen } from "../public/src/screen.js";
import { createTextLayer } from "../public/src/text-layer.js";
import { direction } from "../public/src/touch.js";
import { SCENARIOS, makeScript, traceOf } from "../tools/scripts.mjs";

const drawn = new Set(
  SCENARIOS.flatMap((s) => traceOf(makeScript(s), s))
    .filter((line) => line.startsWith("S "))
    .map((line) => line.replace(/^S \w+ \d+ \d+ /, "")),
);

test("every text the game draws has its Italian, and fits the window", () => {
  assert.ok(drawn.size > 20);
  for (const text of drawn) {
    assert.ok(isKnown(text), text);
    const italian = translate(text, "it");
    assert.ok(italian.length <= 80, italian);
    assert.match(italian, /^[\x20-\x7e]*$/);
    assert.equal(translate(text, "en"), text);
  }
});

test("both languages have the same page texts, and the page uses known ones", () => {
  assert.deepEqual(Object.keys(UI.it).sort(), Object.keys(UI.en).sort());
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  for (const [, key] of html.matchAll(/data-text="(\w+)"/g)) assert.ok(UI.en[key], key);
});

test("a change of language redraws the text and restores what was under it", () => {
  const screen = createScreen(0x123456);
  const settings = { language: "en", touch: false };
  const layer = createTextLayer(screen, settings);
  const picture = (language) => {
    const fresh = createScreen(0x123456);
    const text = translate("Next Level", language);
    fresh.drawString(0xff, 400 - text.length * 5, 250, text);
    return fresh.pixels;
  };
  screen.drawString(0xff, 400 - screen.textWidth("Next Level") / 2, 250, "Next Level");
  assert.deepEqual(screen.pixels, picture("en"));
  settings.language = "it";
  layer.refresh();
  assert.deepEqual(screen.pixels, picture("it"));
  settings.language = "en";
  layer.refresh();
  assert.deepEqual(screen.pixels, picture("en"));
});

test("a slide of the finger gives one of four directions", () => {
  assert.equal(direction(3, -5), null);
  assert.equal(direction(30, 5), "ArrowRight");
  assert.equal(direction(-30, 5), "ArrowLeft");
  assert.equal(direction(5, 30), "ArrowDown");
  assert.equal(direction(5, -30), "ArrowUp");
});
