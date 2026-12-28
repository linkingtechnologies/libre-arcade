// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The port running on its own clock, as the page runs it: the title, the keys, the pause.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Machine } from '../public/src/machine.js';
import { Controls, KEYS } from '../public/src/controls.js';
import * as A from '../public/src/atari.js';

function start() {
  const machine = new Machine({ seed: 1 }), controls = new Controls(), marks = [];
  machine.game.env = machine;
  machine.mark = (name) => { if (name !== 'MAINLOOP' && name !== 'HDELAY') marks.push(name); };
  const run = (frames) => {
    for (let i = 0; i < frames; i++) {
      machine.input = controls.sample();
      machine.frame();
      controls.consumed(machine.polled);
    }
  };
  const tap = (key, frames = 40) => { controls.press(KEYS[key], key); controls.release(KEYS[key], key); run(frames); };
  return { machine, controls, marks, run, tap, ram: machine.game.ram };
}

test('left alone, the title gives way to the demonstration, which ends and returns to the title', () => {
  const { marks, run, ram } = start();
  run(900);
  assert.ok(marks.includes('BEGIN'));
  assert.equal(ram[A.DEMOFLAG], 5);
  run(3000);
  assert.ok(marks.includes('GAMEOVER'));
  assert.equal(marks.filter((m) => m === 'TITLE').length, 2);
});

test('a short press on the title chooses the players and the level once, then START plays', () => {
  const { marks, run, tap, ram } = start();
  run(20);
  tap('ShiftLeft');
  assert.equal(ram[A.PLAYER], 1);
  tap('KeyO');
  tap('KeyO');
  assert.equal(ram[A.LEVEL], 2);
  tap('Enter');
  assert.equal(ram[A.DEMOFLAG], 0);
  assert.ok(marks.includes('NEXTANT'));
  assert.equal(ram[A.ROUND], 2);
});

test('the ant walks where it is pushed, digs and lays eggs', () => {
  const { controls, run, tap, ram } = start();
  run(20);
  tap('Enter');
  const x = ram[A.XLOC], eggs = ram[A.EGGS];
  controls.press('left', 'ArrowLeft');
  run(120);
  controls.release('left', 'ArrowLeft');
  assert.ok(ram[A.XLOC] < x);
  assert.ok(ram[A.SCORE1] > 0, 'earth dug scores');
  tap('Space', 5);
  assert.equal(ram[A.EGGS], eggs - 1);
});

test('OPTION pauses the game and OPTION again resumes it; SELECT returns to the title', () => {
  const { machine, controls, marks, run, tap, ram } = start();
  run(20);
  tap('Enter');
  controls.press('left', 'ArrowLeft');
  run(30);
  tap('KeyP', 5);
  const frozen = ram.slice(0, 0x2800), picture = machine.picture.slice();
  run(300);
  assert.deepEqual(ram.slice(A.XLOC, A.YLOC + 1), frozen.slice(A.XLOC, A.YLOC + 1));
  assert.deepEqual(ram.slice(A.BONUS, A.BONUS + 4), frozen.slice(A.BONUS, A.BONUS + 4), 'the bonus waits too');
  assert.deepEqual(machine.picture, picture);
  tap('KeyP', 60);
  assert.notDeepEqual(ram.slice(A.XLOC, A.YLOC + 1), frozen.slice(A.XLOC, A.YLOC + 1));
  controls.clear();
  tap('Backspace', 10);
  assert.equal(marks.at(-1), 'TITLE2');
});

test('two joystick directions: opposite ones give the latest, others both, as on a real stick', () => {
  const controls = new Controls();
  controls.press('left', 'a'); controls.press('right', 'b');
  assert.equal(controls.sample().stick, 15 & ~8);
  controls.release('right', 'b');
  assert.equal(controls.sample().stick, 15 & ~4);
  controls.press('up', 'c');
  assert.equal(controls.sample().stick, 15 & ~4 & ~1);
});

test('a press stays until the program has looked, and no longer', () => {
  const controls = new Controls();
  controls.press('fire', 'x'); controls.release('fire', 'x');
  controls.consumed({ fire: false, console: false });
  assert.equal(controls.sample().fire, true);
  controls.consumed({ fire: true, console: false });
  assert.equal(controls.sample().fire, false);
  controls.press('start', 'y');
  controls.consumed({ fire: false, console: true });
  assert.equal(controls.sample().console, 1, 'still held down');
});
