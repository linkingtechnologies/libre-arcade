// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Rand } from "../public/src/rand.mjs";
import { gameScenario } from "../tools/scenarios.mjs";
import { CARDSETS, runScript } from "../tools/virtual.mjs";

test("rand() gives the GNU C library's sequence", () => {
  const rand = new Rand(1);
  assert.deepEqual([rand.next(), rand.next(), rand.next()], [1804289383, 846930886, 1681692777]);
});

// The one change to the original's behaviour: it never counted the fourth player's pairs and tries.
test("the fourth player's pairs are counted", async () => {
  const { game } = await runScript(gameScenario(9, { players: 4 }));
  assert.equal(game.finished, true);
  assert.equal(game.found.reduce((a, b) => a + b), 14);
  assert.ok(game.played[3] > 0);
});

test("every card set is complete", async () => {
  for (const name of CARDSETS) {
    const files = ["cardinfo.txt", "cardpic.png", "samplefound.wav", "samplefinished.wav", ...Array.from({ length: 14 }, (_, i) => `cardsample-${i + 1}.wav`)];
    const read = await Promise.all(files.map((file) => readFile(new URL(`../public/cards/${name}/${file}`, import.meta.url))));
    assert.equal(new Set(read.slice(4).map((b) => b.toString("base64"))).size, 14, `${name}: two pairs sound the same`);
  }
});
