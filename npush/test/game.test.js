// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the port does beyond the original, and its own parts.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { LEVELS, LOGO } from '../public/src/assets.js';
import { DOWN, KEY, NPush, UP } from '../public/src/npush.js';
import { WORDS } from '../public/src/words.js';
import { cellAt, layout, levelAreas } from '../public/src/view.js';
import { assets, render } from '../tools/make-assets.mjs';

const enter = { type: 'key', code: 10 };
const arrow = (code) => ({ type: 'key', code });
const press = (x, y) => ({ type: 'mouse', pressed: true, x, y });
const release = { type: 'mouse', pressed: false, x: 0, y: 0 };

const newGame = (options) => new NPush({ levels: LEVELS, logo: LOGO, ...options });

// level n, 1 for the first
function open(game, n = 1) {
  game.send(enter);
  game.send({ type: 'pick', index: n - 1 });
  assert.equal(game.at.mode, 'game');
  return game;
}

const where = (game) => [game.at.player.x, game.at.player.y];

test('assets.js is what tools/make-assets.mjs writes from the original', () => {
  assert.equal(readFileSync(new URL('../public/src/assets.js', import.meta.url), 'utf8'), render(assets()));
  assert.equal(LEVELS.length, 19);
  assert.equal(LOGO.length, 20);
});

test('a walk with the mouse can be undone', () => {
  const game = open(newGame());
  const start = where(game);
  // two cells to the left of the player, in screen cells
  game.send(press(start[0] - 2 + 2, start[1] + 1));
  assert.equal(game.at.mode, 'holding');
  game.send(release);
  assert.deepEqual(where(game), [start[0] - 2, start[1]]);
  game.send({ type: 'key', code: 'u'.charCodeAt(0) });
  assert.deepEqual(where(game), start);
});

test('with originalUndo the walk stays, as in the original', () => {
  const game = open(newGame({ originalUndo: true }));
  const start = where(game);
  game.send(arrow(KEY.RIGHT));
  game.send(press(start[0] - 3 + 2, start[1] + 1));
  game.send(release);
  game.send({ type: 'key', code: 'u'.charCodeAt(0) });
  // back to before the arrow, the walk lost with it
  assert.deepEqual(where(game), start);
});

test('a lost pointer walks nowhere', () => {
  const game = open(newGame());
  const start = where(game);
  game.send(press(start[0], start[1] + 1));
  game.send({ type: 'cancel' });
  assert.equal(game.at.mode, 'game');
  assert.deepEqual(where(game), start);
});

test('a press outside the map does nothing', () => {
  const game = open(newGame());
  for (const [x, y] of [[0, 0], [79, 23], [2, 23], [60, 5]]) {
    game.send(press(x, y));
    assert.equal(game.at.mode, 'game');
    game.send(release);
  }
});

test('the on-screen buttons act whatever the keys are bound to', () => {
  const game = newGame();
  const action = (name, code) => ({ type: 'action', action: name, code });
  game.send(action(DOWN, KEY.DOWN));
  assert.equal(game.term.row(6).slice(3, 6), '* C');
  game.config.bind(UP, KEY.DOWN);
  game.send(action(DOWN, KEY.DOWN));
  assert.equal(game.term.row(7).slice(3, 6), '* Q');
});

test('after Quit, Enter starts the program again', () => {
  const game = newGame();
  game.send({ type: 'pick', index: 2 });
  assert.equal(game.at.mode, 'shell');
  assert.equal(game.term.row(0).trim(), '$');
  game.send({ type: 'key', code: 'x'.charCodeAt(0) });
  assert.equal(game.at.mode, 'shell');
  game.send(enter);
  assert.equal(game.at.mode, 'menu');
});

test('Italian: every text and comment has its translation', () => {
  const { comments, text } = WORDS.it;
  for (const { name, text: level } of LEVELS) {
    assert.ok(text[name], name);
    for (const row of level.split('\n')) {
      const mark = row.search(/[,;]/);
      const tail = mark < 0 ? '' : row.slice(mark + 1).trim();
      // names and addresses stay as they are
      if (!tail || /Rojek|gmail/.test(tail)) continue;
      assert.ok(comments[tail], `${name}: ${tail}`);
      const lead = row.slice(mark + 1).match(/^ */)[0];
      assert.ok(mark + 3 + lead.length + comments[tail].length <= 80, `too wide: ${comments[tail]}`);
    }
  }
  for (const value of Object.values(text)) assert.ok(value.length <= 40, value);
});

test('Italian is drawn on the screen and English comes back', () => {
  const game = newGame({ language: 'it' });
  assert.match(game.term.row(5), /Nuova partita/);
  open(game);
  assert.match(game.term.row(3), /Elementi del gioco:/);
  game.language = 'en';
  game.send({ type: 'redraw' });
  assert.match(game.term.row(3), /Game Elements:/);
});

test('a wide canvas shows the whole screen', () => {
  const game = open(newGame());
  const placed = layout(game, 1000, 600);
  assert.equal(placed.length, 1);
  assert.deepEqual([placed[0].w, placed[0].h], [80, 24]);
  assert.deepEqual(cellAt(placed, placed[0].left + 1, placed[0].top + 1), { x: 0, y: 0 });
  assert.equal(cellAt(placed, -5, 0), null);
});

test('a narrow canvas shows the level large, with the player in sight', () => {
  for (let n = 1; n <= LEVELS.length; n++) {
    const game = open(newGame(), n);
    const placed = layout(game, 360, 420);
    const x = game.at.player.x + 2;
    const y = game.at.player.y + 1;
    const map = placed.find((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);
    assert.ok(map, `level ${n}: the player is not shown`);
    assert.ok(map.cw >= 10, `level ${n}: ${map.cw}`);
    for (const p of placed) {
      assert.ok(p.left >= -0.01 && p.left + p.w * p.cw <= 360.01, `level ${n}: too wide`);
      assert.ok(p.top >= -0.01 && p.top + p.h * p.ch <= 420.01, `level ${n}: too tall`);
    }
  }
});

test('on a low and wide canvas the comments go beside the level', () => {
  for (let n = 1; n <= LEVELS.length; n++) {
    const game = open(newGame(), n);
    const placed = layout(game, 478, 333);
    for (const p of placed) {
      assert.ok(p.left >= -0.01 && p.left + p.w * p.cw <= 478.01, `level ${n}: too wide`);
      assert.ok(p.top >= -0.01 && p.top + p.h * p.ch <= 333.01, `level ${n}: too tall`);
    }
  }
  const placed = layout(open(newGame()), 478, 333);
  assert.equal(placed.length, 3);
  assert.ok(placed[1].left > placed[0].left + placed[0].w * placed[0].cw);
});

test('the comments of a level are a part of their own', () => {
  const game = open(newGame());
  const { map, title, tips } = levelAreas(game.at.level, game.term);
  assert.deepEqual(map, { x: 3, y: 3, w: 15, h: 9 });
  assert.equal(title.y, 1);
  assert.ok(tips.x >= 22);
});

test('a narrow menu keeps every line within the canvas', () => {
  const game = newGame();
  game.send(enter);
  const placed = layout(game, 360, 500);
  for (const place of game.at.places) {
    const part = placed.find((p) => place.y >= p.y && place.y < p.y + p.h && place.x >= p.x && place.x < p.x + p.w);
    assert.ok(part, `line at ${place.x},${place.y} not shown`);
    assert.ok(part.cw >= 7);
  }
});
