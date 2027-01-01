// The way through the menus, and the shapes of the screen.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, MAX_PLAYERS, Menus } from '../public/src/menus.js';
import { fit, menuSize, raceSize } from '../public/src/screen.js';
import { TEXT } from '../public/src/text.js';

const choose = (menus, ...boxes) => boxes.map((box) => menus.choose(box)).at(-1);

test('a timed race: type, track, drivers and cars, then Done', () => {
  const menus = new Menus();
  assert.equal(choose(menus, 0, 0, 3), null);
  assert.equal(menus.view(TEXT.en).title, 'Add Player 1');
  assert.equal(menus.choose(2), null, 'Done with nobody does nothing');
  choose(menus, 1, 0);
  assert.equal(menus.view(TEXT.en).current, 1, 'the menu of drivers keeps its line');
  choose(menus, 0, 2);
  assert.deepEqual(menus.choose(2), {
    type: 'start',
    setup: { mode: 'race', track: 'Snake', players: [{ car: 'sedan', ai: false }, { car: 'roadster', ai: true }] },
  });
  assert.equal(menus.screen, 'main');
});

test('the other games need two drivers', () => {
  for (const type of [1, 2]) {
    const menus = new Menus();
    choose(menus, 0, type, 0, 0, 1);
    assert.equal(menus.choose(2), null);
    choose(menus, 0, 1);
    assert.equal(menus.choose(2).setup.players.length, 2);
  }
});

test('the eightieth driver starts the race', () => {
  const menus = new Menus();
  choose(menus, 0, 0, 0);
  for (let i = 1; i < MAX_PLAYERS; i++) assert.equal(choose(menus, 0, 0), null);
  assert.equal(choose(menus, 0, 0).setup.players.length, MAX_PLAYERS);
});

test('up and down stop at the ends, Escape goes to the main menu', () => {
  const menus = new Menus();
  menus.move(-1);
  assert.equal(menus.current, 0);
  menus.move(1);
  menus.move(5);
  assert.equal(menus.current, 2);
  menus.choose();
  assert.equal(menus.view(TEXT.en).kind, 'credits');
  menus.back();
  assert.equal(menus.screen, 'main');
  assert.equal(menus.current, 2);
});

test('preferences go round as in the original and are kept only by Save', () => {
  const menus = new Menus();
  menus.choose(1);
  for (let i = 0; i < 5; i++) menus.choose(0);
  assert.equal(menus.draft.particles, 1000);
  for (let i = 0; i < 9; i++) menus.choose(1);
  assert.equal(menus.draft.fuse, 5);
  menus.choose(3);
  assert.deepEqual(menus.settings, DEFAULTS);
  choose(menus, 1, 2);
  assert.deepEqual(menus.choose(4), { type: 'save', settings: { ...DEFAULTS, sound: false } });
});

test('the screen takes the shape of the window, within limits', () => {
  assert.deepEqual(raceSize(1024, 768), { width: 1024, height: 768 });
  assert.deepEqual(raceSize(375, 750), { width: 640, height: 1280 });
  assert.deepEqual(raceSize(800, 320), { width: 1500, height: 600 });
  assert.deepEqual(menuSize(375, 750), { width: 480, height: 960 });
  assert.deepEqual(menuSize(1200, 600), { width: 1200, height: 600 });
  assert.deepEqual(menuSize(0, 0), { width: 480, height: 600 });
  assert.deepEqual(fit(800, 600, 400, 400), { width: 400, height: 300 });
});
