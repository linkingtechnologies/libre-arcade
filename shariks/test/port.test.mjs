// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { GAME_FINISHED, GAME_MENU, GAME_PAUSED, GAME_RUNNING, Keyboarder } from "../public/src/field.js";
import { Game } from "../public/src/game.js";
import { JavaRandom } from "../public/src/java-random.js";
import { decodePng } from "../public/src/png.js";
import { COLORS, SPRITE_FILES, areaScale, tint } from "../public/src/skin.js";
import { GAMES } from "./games.mjs";
import { play } from "./trace.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url));
const digests = JSON.parse(read("./oracle-digests.json"));

test("java.util.Random: the documented sequence for seed 42", () => {
  const random = new JavaRandom(42);
  assert.equal(random.nextInt(), -1170105035);
  assert.equal(random.nextInt(), 234785527);
  assert.equal(new JavaRandom(42).nextInt(10), 0);
  assert.equal(new JavaRandom(42).nextDouble(), 0.7275636800328681);
});

test(`${GAMES.length} seeded games match the Java original, frame by frame`, () => {
  assert.equal(digests.length, GAMES.length);
  for (const expected of digests) {
    const { lines } = play(expected);
    assert.equal(lines.length, expected.ran, `seed ${expected.seed}`);
    assert.equal(createHash("sha256").update(lines.join("\n")).digest("hex"), expected.sha256,
      `seed ${expected.seed}`);
  }
  assert.ok(digests.some((d) => d.state === GAME_FINISHED), "at least one game is won");
});

test("tinted and reduced sprites match Java (one level of one channel at most)", async () => {
  const names = JSON.parse(read("./java-sprites.json"));
  const java = read("./java-sprites.rgba");
  let offset = 0;
  for (const name of names) {
    const [, kind, orientation, color] = /^([a-z]+?)([0-7])([a-z]+)$/.exec(name);
    const file = kind === "player" ? SPRITE_FILES.head[orientation] : SPRITE_FILES[kind];
    const source = await decodePng(new Uint8Array(read(`../public/assets/${file}`)));
    const size = { player: 18, tail: 10, crazy: 26 }[kind];
    const pixels = areaScale(tint(source.data, COLORS[color]), source.width, source.height, size, size);
    for (let i = 0; i < pixels.length; i++) {
      assert.ok(Math.abs(pixels[i] - java[offset + i]) <= 1, `${name} byte ${i}`);
    }
    offset += pixels.length;
  }
  assert.equal(names.length, 50);
  assert.equal(offset, java.length);
});

function newGame(players = 1) {
  const game = new Game(new JavaRandom(1), new JavaRandom(2));
  if (players) game.startGame(players);
  return game;
}

test("menu: arrows wrap and Enter starts the chosen number of players", () => {
  const game = newGame(0);
  assert.match(game.message, /> Single Player </);
  game.keyPressed(38);
  assert.match(game.message, /> Four Players </);
  game.keyPressed(40);
  game.keyPressed(40);
  game.keyPressed(10);
  assert.equal(game.message, null);
  assert.equal(game.field.players.length, 2);
  assert.deepEqual(game.field.players.map((p) => [p.name, p.keys]), [["Green player", 0], ["Blue player", 3]]);
  assert.equal(game.field.shariks.length, 14);
});

test("Escape opens the menu and resumes; Pause freezes", () => {
  const game = newGame();
  game.update();
  game.keyPressed(27);
  assert.equal(game.field.state, GAME_MENU);
  assert.match(game.message, /games1729/);
  game.keyPressed(27);
  assert.equal(game.field.state, GAME_RUNNING);
  game.keyPressed(19);
  assert.equal(game.field.state, GAME_PAUSED);
  const x = game.field.shariks[0].x;
  for (let i = 0; i < 30; i++) game.update();
  assert.equal(game.field.shariks[0].x, x);
  game.keyPressed(19);
  assert.equal(game.field.state, GAME_RUNNING);
  assert.equal(game.message, null);
});

test("two held arrows give a diagonal, releasing one leaves the other", () => {
  const player = new Keyboarder(newGame().field, "green", "p", 0);
  player.keyPressed(38);
  player.keyPressed(39);
  assert.equal(player.direction, 1);
  player.keyReleased(38);
  assert.equal(player.direction, 2);
  player.keyReleased(39);
  assert.equal(player.direction, -1);
});

test("a win is announced and the menu returns after three seconds", () => {
  const won = digests.find((d) => d.state === GAME_FINISHED);
  const game = new Game(new JavaRandom(won.seed), new JavaRandom(won.placement));
  // Replay through the trace's own script.
  const script = play(won).script.trim().split("\n").slice(1).map((line) => line.split(" "));
  game.startGame(won.players);
  let next = 0;
  for (let frame = 0; game.field.state === GAME_RUNNING; frame++) {
    while (script[next] && Number(script[next][0]) === frame) {
      const [, type, key] = script[next++];
      game[type === "P" ? "keyPressed" : "keyReleased"](Number(key));
    }
    game.update();
  }
  assert.match(game.message, /^(Green|Blue|Red|Black) player wins!$/);
  for (let i = 0; i < 179; i++) game.update();
  assert.equal(game.menu, null);
  for (let i = 0; i < 3; i++) game.update();
  assert.match(game.message, /Single Player/);
});

test("the page is self-contained apart from the counter", () => {
  const html = String(read("../public/index.html"));
  // Links the player may follow are fine; nothing else is loaded from outside.
  const loaded = html.replace(/<a [^>]*>/g, "");
  const remote = [...loaded.matchAll(/(?:src|href)="(?:https?:)?\/\/([^/"]+)/g)].map((m) => m[1]);
  assert.deepEqual(remote, ["gc.zgo.at"]);
  assert.match(html, /href="https:\/\/linkingtechnologies\.github\.io\/libre-arcade\/"/);
  for (const [, path] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (path.startsWith("https:")) continue;
    if (!path.startsWith("//")) assert.ok(existsSync(new URL(`../public/${path}`, import.meta.url)), path);
  }
});

test("shipped pictures are the reference's own bytes", () => {
  for (const file of [...SPRITE_FILES.head, SPRITE_FILES.tail, SPRITE_FILES.crazy, SPRITE_FILES.background]) {
    assert.ok(read(`../public/assets/${file}`)
      .equals(read(`../reference/shariks-0.3.0-src/res/skins/default/${file}`)), file);
  }
});
