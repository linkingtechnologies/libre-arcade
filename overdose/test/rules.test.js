// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Expected values are worked out by hand from the original source. The level
// pictures use: 0 empty, 1 purple, 2 blue, 3 yellow, 9 bomb.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../public/src/levels.js';
import {
  ANIMATION, BOMB, EMPTY, EXPLODED, Round, layout, levelForCode, newHallOfShame, placeScore, result,
  signScore, typeLetter,
} from '../public/src/rules.js';
import { solve } from './solve.js';

const level = (source, extra = {}) => ({
  cols: source[0].length,
  rows: source.length,
  time: 20,
  par: 9,
  bombs: 0,
  colours: 2,
  source,
  target: source.map((row) => '0'.repeat(row.length)),
  ...extra,
});
const board = (round) => Array.from({ length: round.level.rows }, (_, y) =>
  Array.from({ length: round.level.cols }, (_, x) => round.cell(x + 1, y + 1)).join(' '));
const centre = (round, x, y) => {
  const origin = layout(round.level);
  return { x: origin.x + x * 16 + 8, y: origin.y + y * 16 + 8, down: true };
};
const up = { x: 0, y: 0, down: false };
const frames = (round, n, pointer = up) => {
  const events = [];
  for (let i = 0; i < n; i++) events.push(...round.frame(pointer).events);
  return events;
};
/** A round past the appearing blocks, so that nothing moves. */
const settled = (spec, options) => {
  const round = new Round(spec, options);
  frames(round, 3);
  return round;
};

test('a click changes the four neighbours, not the cell, and nothing outside the map', () => {
  const round = settled(level(['000', '000', '000']));
  round.press(2, 2);
  assert.deepEqual(board(round), ['0 1 0', '1 0 1', '0 1 0']);
  round.press(1, 1);
  assert.deepEqual(board(round), ['0 0 0', '0 0 1', '0 1 0']);
  assert.equal(round.cell(0, 1), EMPTY);
  assert.equal(round.moves, 2);
});

test('the colours of a level come round in order', () => {
  for (const colours of [2, 3, 4]) {
    const round = settled(level(['000'], { colours }));
    const seen = Array.from({ length: colours }, () => (round.press(2, 1), round.cell(1, 1)));
    assert.deepEqual(seen, [...Array(colours).keys()].map((i) => (i + 1) % colours));
  }
});

test('every shape of an animation lasts two frames', () => {
  assert.deepEqual([ANIMATION[1], ANIMATION[2], ANIMATION[17], ANIMATION[19], ANIMATION[35]], [9, 9, 0, 16, 1]);
  assert.equal(Object.keys(ANIMATION).length, 124);
});

test('the blocks appear in two frames at the start of a level', () => {
  const round = new Round(level(['10']));
  assert.equal(round.frame(up).draws.length, 2);
  assert.equal(round.frame(up).draws.length, 2);
  assert.equal(round.frame(up).draws.length, 0);
});

test('a level is passed 19 frames after the click that solves it', () => {
  const round = settled(level(['101']));
  const { events } = round.frame(centre(round, 2, 1));
  assert.deepEqual(events, [{ type: 'block' }]);
  frames(round, 18);
  assert.equal(round.finished, false);
  frames(round, 1);
  assert.equal(round.finished, true);
});

test('a held button clicks again every 12 frames', () => {
  // The corner clicked is not changed by the click, so the level never ends.
  const round = settled(level(['10000', '00000']));
  const clicked = [];
  for (let n = 1; n <= 40; n++) {
    if (round.frame(centre(round, 1, 1)).events.length) clicked.push(n);
  }
  assert.deepEqual(clicked, [1, 13, 25, 37]);
});

test('the pointer picks a cell by its 16 pixels, and is outside next to the map', () => {
  const round = new Round(level(['000', '000', '000']));
  const { x, y } = layout(round.level);
  assert.deepEqual({ x, y }, { x: 66, y: 66 });
  assert.deepEqual(round.cellAt(82, 82), { x: 1, y: 1, inside: true });
  assert.deepEqual(round.cellAt(97, 113), { x: 1, y: 2, inside: true });
  assert.deepEqual(round.cellAt(98, 114), { x: 2, y: 3, inside: true });
  assert.equal(round.cellAt(81, 82).inside, false);
  assert.equal(round.cellAt(130, 82).inside, false);
});

test('the buttons answer without costing a move', () => {
  const round = settled(level(['101']));
  assert.deepEqual(round.frame({ x: 269, y: 124, down: true }).events, [{ type: 'button', name: 'restart' }]);
  assert.deepEqual(round.frame({ x: 231, y: 138, down: true }).events, [{ type: 'button', name: 'sound' }]);
  assert.equal(round.sound, false);
  assert.equal(round.moves, 0);
});

test('the time bar gains a pixel every time / 2 + 1 frames and stops at 92', () => {
  const round = new Round(level(['101'], { time: 8 }));
  frames(round, 4);
  assert.equal(round.bar, 0);
  frames(round, 1);
  assert.equal(round.bar, 1);
  frames(round, 455);
  assert.deepEqual([round.bar, round.outOfTime], [92, true]);
  frames(round, 100);
  assert.equal(round.bar, 92);
});

test('a level passes within par: 500, 100 a move under it and 10 a pixel left', () => {
  // The numbers the original shows for level 1 solved in two moves (specs/port-map.md).
  assert.deepEqual(result({ moves: 2, bar: 72, level: { par: 4 } }), { passed: true, points: 900, bonus: 200 });
  assert.deepEqual(result({ moves: 4, bar: 92, level: { par: 4 } }), { passed: true, points: 500, bonus: 0 });
  assert.deepEqual(result({ moves: 5, bar: 0, level: { par: 4 } }), { passed: false, points: 0, bonus: 0 });
});

test('a click next to a bomb blows up nine cells, which empty 35 frames later', () => {
  const round = settled(level(['0000', '0091', '0001'], { bombs: 0 }));
  const { events } = round.frame(centre(round, 2, 2));
  assert.deepEqual(events, [{ type: 'block' }, { type: 'explosion' }]);
  // The clicked cell is one of the nine. Of the other neighbours only (1, 2) was
  // out of the blast, and it changes.
  assert.equal(round.cell(3, 2), EXPLODED);
  assert.equal(round.cell(1, 2), 1);
  assert.equal(round.cell(4, 1), EXPLODED);
  frames(round, 34);
  assert.equal(round.cell(3, 2), EXPLODED);
  frames(round, 1);
  assert.deepEqual(board(round), ['0 0 0 0', '1 0 0 0', '0 0 0 0']);
});

test('bombs set each other off', () => {
  const round = settled(level(['09000', '00900', '00090']));
  round.press(1, 1);
  assert.deepEqual([round.cell(4, 3), round.cell(5, 2)], [EXPLODED, EXPLODED]);
});

test('an exploding cell cannot be changed, and a bomb does not count in the comparison', () => {
  const round = settled(level(['90000']));
  round.press(2, 1);
  round.press(3, 1);
  assert.equal(round.cell(2, 1), EXPLODED);
  const waiting = settled(level(['90'], { target: ['10'] }));
  assert.equal(waiting.matches(), true);
});

test('a level whose only difference is a bomb passes without a click', () => {
  // The original shows 5420 for this level: 500, 40 moves under par and the whole bar.
  const round = new Round(level(['900', '000', '000'], { target: ['100', '000', '000'], time: 60, par: 40 }));
  frames(round, 3);
  assert.equal(round.finished, true);
  assert.deepEqual(result(round), { passed: true, points: 5420, bonus: 920 });
});

test('a changed cell becomes a bomb when the roll falls in the second interval', () => {
  const rolls = [0.3, 0.1];
  const round = settled(level(['000'], { bombs: 2 }), { random: () => rolls.shift() });
  round.press(2, 1);
  assert.deepEqual([round.cell(1, 1), round.cell(3, 1)], [BOMB, 1]);
});

test('passwords open their level, anything else the first', () => {
  assert.equal(levelForCode(LEVELS, 'PARTSOFM'), 2);
  assert.equal(levelForCode(LEVELS, LEVELS[49].code), 50);
  assert.equal(levelForCode(LEVELS, 'NONSENSE'), 1);
  assert.equal(levelForCode(LEVELS, ''), 1);
});

test('the letter board rubs out, stops at the length and ends', () => {
  assert.deepEqual(typeLetter('AB', '<', 8), { text: 'A', done: false });
  assert.deepEqual(typeLetter('AB', 'C', 2), { text: 'AB', done: false });
  assert.deepEqual(typeLetter('AB', '>', 8), { text: 'AB', done: true });
});

test('a score enters the Hall of Shame only by beating one in it', () => {
  const empty = newHallOfShame();
  assert.equal(placeScore(empty, 0).place, -1);
  const first = placeScore(empty, 900);
  assert.equal(first.place, 0);
  const second = placeScore(signScore(first.table, 0, 'ANNA'), 900);
  assert.equal(second.place, 1);
  assert.equal(second.table.length, 10);
  assert.equal(second.table[0].name, 'ANNA            ');
});

test('every level can be passed within par', () => {
  for (const [i, spec] of LEVELS.entries()) {
    const clicks = solve(spec);
    assert.ok(clicks, `level ${i + 1} has no solution`);
    assert.ok(clicks.length <= spec.par, `level ${i + 1} needs ${clicks.length}, par ${spec.par}`);
    const round = settled(spec);
    for (const [x, y] of clicks) {
      assert.equal(round.finished, false, `level ${i + 1} ended early`);
      round.frame(centre(round, x, y));
      frames(round, 11);
    }
    frames(round, 30);
    assert.equal(round.finished, true, `level ${i + 1}`);
    assert.equal(result(round).passed, true);
  }
});
