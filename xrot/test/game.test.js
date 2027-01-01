// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The order of the screens, their timing and the best times.

import assert from 'node:assert/strict';
import test from 'node:test';

import courses from '../public/src/courses.js';
import fonts from '../public/src/fonts.js';
import packedBackgrounds from '../public/src/backgrounds.js';
import { Game } from '../public/src/game.js';
import { decode } from '../public/src/pictures.js';
import { NO_TIME, Records, cleanName } from '../public/src/records.js';
import { EN, IT } from '../public/src/words.js';
import { pictures } from '../tools/scenarios.mjs';
import { solve } from '../tools/solve.mjs';

const backgrounds = Object.fromEntries(Object.entries(packedBackgrounds).map(([n, p]) => [n, decode(p)]));
const memory = () => {
  const map = new Map();
  return { get: (k) => map.get(k) ?? null, set: (k, v) => map.set(k, v) };
};

function newGame(storage = memory()) {
  const records = new Records(storage, () => 'player');
  return new Game({
    pictures, backgrounds, fonts, words: { ...EN, none: 'none' }, courses, records, seed: 1,
  });
}

// milliseconds until the game reaches a state
function until(game, state, limit = 60000) {
  let ms = 0;
  while (game.state !== state) {
    assert.ok(ms < limit, `never reached ${state}, still ${game.state}`);
    game.advance(10);
    ms += 10;
  }
  return ms;
}

function startCourse(game, number) {
  until(game, 'keys');
  game.key('space', true);
  game.key(String(number), true);
  until(game, 'countdown');
}

test('the title turns, grows and then shows the keys', () => {
  const game = newGame();
  assert.equal(game.state, 'spin');
  const ms = until(game, 'keys');
  assert.equal(ms, 128 * 30 + 50 * 30);
});

test('space during the title animation only skips it', () => {
  const game = newGame();
  game.key('space', true);
  assert.equal(game.state, 'keys');
  game.key('3', true);
  assert.equal(game.state, 'select');
});

test('the course list wraps and remembers the choice', () => {
  const game = newGame();
  game.key('space', true);
  game.key('space', true);
  game.key('up', true);
  assert.equal(game.selected, 6);
  game.key('space', true);
  assert.equal(game.course, 7);
  until(game, 'countdown');
  game.key('escape', true);
  until(game, 'spin');
  assert.equal(game.selected, 6);
});

test('the countdown lasts 2.1 seconds', () => {
  const game = newGame();
  startCourse(game, 2);
  assert.equal(until(game, 'play'), 2100);
});

test('escape leaves a course and enter starts it again on the same maze', () => {
  const game = newGame();
  startCourse(game, 7);
  until(game, 'play');
  const map = game.map;
  game.advance(600);
  game.key('enter', true);
  until(game, 'countdown');
  assert.equal(game.map, map);
  until(game, 'play');
  game.key('escape', true);
  until(game, 'spin');
});

test('a course played to the goal gives a time, a record and the title again', () => {
  const storage = memory();
  const game = newGame(storage);
  const way = solve(1, 1);
  startCourse(game, 1);
  until(game, 'play');
  while (game.state === 'play') {
    for (const [at, name, down] of way.events) if (at === game.ticks) game.key(name, Boolean(down));
    game.step();
  }
  assert.equal(game.state, 'goal');
  until(game, 'result');
  assert.equal(game.ticks, way.ticks);
  assert.equal(game.time, (way.ticks + 1) * 3);
  assert.equal(game.rank, 1);
  assert.deepEqual(new Records(storage, () => 'x').table(1)[0], { time: game.time, name: 'player' });
  game.key('space', true);
  assert.equal(game.state, 'spin');
});

test('a time enters the three best only when strictly better', () => {
  const records = new Records(memory(), () => 'me');
  assert.equal(records.add(3, 500), 1);
  assert.equal(records.add(3, 500), 2);
  assert.equal(records.add(3, 400), 1);
  assert.equal(records.add(3, 600), 0);
  assert.equal(records.add(3, NO_TIME), 0);
  assert.deepEqual(records.table(3).map((r) => r.time), [400, 500, 500]);
});

test('names keep ten characters the fonts can draw', () => {
  assert.equal(cleanName('Zoë \u0007the 🐖 very long'), 'Zoë the  v');
});

test('saved rubbish is ignored', () => {
  const storage = memory();
  storage.set('xrot.records', '{"not":"a table"}');
  assert.equal(new Records(storage, () => 'me').table(1)[0].time, NO_TIME);
});

test('the language can change on every screen that stands still', () => {
  const game = newGame();
  game.key('space', true);
  game.key('space', true);
  const english = game.win.px.slice();
  game.setWords({ ...IT, none: 'nessuno' });
  assert.notDeepEqual(game.win.px, english);
});
