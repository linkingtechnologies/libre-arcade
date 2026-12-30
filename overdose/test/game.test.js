// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The screens and their order, without a browser.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { Game } from '../public/src/game.js';
import { LEVELS } from '../public/src/levels.js';
import { layout, newHallOfShame } from '../public/src/rules.js';
import { loadAssets } from '../public/src/screen.js';
import { arrange, locate } from '../public/src/view.js';
import { fingerprint, replay } from '../tools/original/pictures.mjs';
import { solve } from './solve.js';

const assets = await loadAssets(async (name) =>
  new Uint8Array(await readFile(new URL(`../public/assets/${name}`, import.meta.url))));

/** A game and a mouse to play it with. */
function start(options) {
  const game = new Game(assets, options);
  const mouse = { x: 8, y: 8, down: false };
  const heard = [];
  const run = (frames) => {
    for (let i = 0; i < frames; i++) {
      game.frame({ ...mouse });
      heard.push(...game.sounds);
    }
  };
  const click = (x, y) => {
    Object.assign(mouse, { x, y, down: true });
    run(3);
    mouse.down = false;
    run(20);
  };
  return { game, mouse, heard, run, click };
}

const letter = (char) => {
  const i = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ<>'.indexOf(char);
  return [91 + 24 * (i % 7), 122 + 20 * Math.floor(i / 7)];
};
const type = (play, text) => {
  for (const char of text) play.click(...letter(char));
};
const cell = (level, x, y) => [layout(level).x + 16 * x + 8, layout(level).y + 16 * y + 8];
const BUTTON = { sound: [238, 131], pause: [257, 131], restart: [276, 131], exit: [295, 131] };

/** From the title to level `n`. */
function atLevel(n, options) {
  const play = start(options);
  play.run(30);
  play.click(160, 100);
  play.run(30);
  if (n > 1) type(play, LEVELS[n - 1].code);
  play.click(...letter('>'));
  play.run(40);
  return play;
}

test('the title plays the tune until a click opens the password screen', () => {
  const play = start();
  play.run(30);
  assert.equal(play.game.view, 'text');
  assert.equal(play.game.music, true);
  play.click(160, 100);
  play.run(30);
  assert.equal(play.game.view, 'letters');
  assert.equal(play.game.music, false);
});

test('the title, the Hall of Shame and the credits take turns, 500 frames each', () => {
  const play = start();
  const seen = [];
  for (const at of [100, 620, 1120, 1620]) {
    play.run(at - (seen.length ? [100, 620, 1120, 1620][seen.length - 1] : 0));
    seen.push(fingerprint(play.game, 'turn'));
  }
  assert.equal(new Set(seen.slice(0, 3)).size, 3);
  assert.equal(seen[3], seen[0]);
});

test('a password starts its level, any other text the first', () => {
  assert.equal(atLevel(50).game.number, 50);
  const play = start();
  play.run(30);
  play.click(160, 100);
  play.run(30);
  type(play, 'WRONG');
  play.click(...letter('>'));
  assert.equal(play.game.number, 1);
});

test('solving a level shows the password of the next and then starts it', () => {
  const play = atLevel(1);
  for (const [x, y] of solve(LEVELS[0])) play.click(...cell(LEVELS[0], x, y));
  play.run(150);
  assert.equal(play.heard.filter((s) => s === 'applause').length, 1);
  assert.ok(play.heard.includes('bonus'));
  assert.ok(play.game.score >= 500);
  play.click(160, 100);
  play.run(80);
  assert.equal(play.game.number, 2);
  assert.equal(play.game.view, 'game');
  assert.equal(play.game.round.moves, 0);
});

test('above par the level starts again with the same score', () => {
  const play = atLevel(1);
  const wasted = Array.from({ length: LEVELS[0].par }, () => [1, 1]);
  for (const [x, y] of [...wasted, ...solve(LEVELS[0])]) play.click(...cell(LEVELS[0], x, y));
  play.run(100);
  assert.ok(play.heard.includes('lose'));
  play.click(160, 100);
  play.run(80);
  assert.equal(play.game.number, 1);
  assert.equal(play.game.round.moves, 0);
  assert.equal(play.game.score, 0);
});

test('pause stops the time bar until a click, and restart starts the level again', () => {
  const play = atLevel(1);
  play.click(...BUTTON.pause);
  const { bar } = play.game.round;
  play.run(500);
  assert.equal(play.game.round.bar, bar);
  play.click(160, 100);
  play.run(100);
  assert.ok(play.game.round.bar > bar);
  play.click(...cell(LEVELS[0], 1, 1));
  assert.equal(play.game.round.moves, 1);
  play.click(...BUTTON.restart);
  play.run(40);
  assert.equal(play.game.round.moves, 0);
});

test('the sound button silences the game and the tune', () => {
  const play = atLevel(1);
  play.click(...BUTTON.sound);
  play.heard.length = 0;
  play.click(...cell(LEVELS[0], 1, 1));
  assert.deepEqual(play.heard, []);
  play.click(...BUTTON.exit);
  play.run(60);
  assert.equal(play.game.view, 'text');
  assert.equal(play.game.music, false);
});

test('a score enters the Hall of Shame with a name, and is saved', () => {
  const saved = [];
  const play = atLevel(1, { saveTable: (table) => saved.push(table) });
  for (const [x, y] of solve(LEVELS[0])) play.click(...cell(LEVELS[0], x, y));
  play.run(150);
  play.click(160, 100);
  play.run(80);
  const { score } = play.game;
  play.click(...BUTTON.exit);
  play.run(40);
  assert.equal(play.game.view, 'letters');
  type(play, 'ADA<A');
  play.click(...letter('>'));
  play.run(40);
  assert.deepEqual(saved.at(-1)[0], { name: 'ADA'.padEnd(16), score });
  assert.equal(saved.at(-1).length, 10);
  assert.equal(play.game.view, 'text');
});

test('leaving with no score goes straight back to the title', () => {
  const play = atLevel(1, { table: newHallOfShame() });
  play.click(...BUTTON.exit);
  play.run(40);
  assert.equal(play.game.view, 'text');
  assert.equal(play.game.music, true);
});

test('passing the last level ends the game', () => {
  const play = atLevel(50);
  for (const [x, y] of solve(LEVELS[49])) play.click(...cell(LEVELS[49], x, y));
  play.run(200);
  assert.equal(play.game.view, 'letters');
  assert.ok(play.heard.includes('cheer'));
  type(play, 'ADA');
  play.click(...letter('>'));
  play.run(40);
  assert.equal(play.game.table[0].name.trim(), 'ADA');
});

// What tools/original/pictures.mjs found identical to the running original.
const recorded = JSON.parse(await readFile(new URL('fixtures/screens.json', import.meta.url), 'utf8'));
for (const { scenario, steps, patch, shots } of recorded) {
  test(`the screens of "${scenario}" are still those compared with the original`, async () => {
    const found = [];
    await replay({ steps, patch }, (name, game) => found.push({ name, sha256: fingerprint(game, name) }));
    assert.deepEqual(found, shots);
  });
}

test('a wide page shows the whole screen, a tall one stacks a level', () => {
  const wide = arrange('game', 1280, 720);
  assert.equal(wide.pieces.length, 1);
  assert.deepEqual(locate(wide, wide.width / 2, wide.height / 2), { x: 160, y: 106 });
  const tall = arrange('game', 390, 800);
  assert.equal(tall.pieces.length, 3);
  assert.ok(tall.width <= 390 && tall.height <= 800);
  // Every button and cell of the screen can be reached.
  for (const point of [[238, 131], [295, 131], [24, 24], [188, 188]]) {
    const piece = tall.pieces.find((p) => point[0] >= p.from.x && point[0] < p.from.x + p.from.width
      && point[1] >= p.from.y && point[1] < p.from.y + p.from.height);
    const x = piece.x + ((point[0] + 0.5 - piece.from.x) * piece.width) / piece.from.width;
    const y = piece.y + ((point[1] + 0.5 - piece.from.y) * piece.height) / piece.from.height;
    assert.deepEqual(locate(tall, x, y), { x: point[0], y: point[1] });
  }
  assert.equal(locate(tall, -1, 0), null);
});
