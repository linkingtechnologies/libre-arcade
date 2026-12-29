// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Key sequences through the whole game, for tools/app-compare.mjs.

const run = (n) => [['n', n]];
const key = (name, after = 1) => [['k', name], ['n', after]];
const keys = (name, times, after = 2) => Array.from({ length: times }, () => key(name, after)).flat();
const hold = (mask, n) => [['h', mask], ['n', n], ['h', 0]];

// From the introduction to the menu; "Continue game" is highlighted.
const menu = [...run(5), ...key('Space', 30)];
const down = (n) => keys('ArrowDown', n);
const enter = (after = 2) => key('Enter', after);
const newGame = (story) => [...menu, ...down(1), ...enter(), ...down(story), ...enter(3)];
// Options is the fourth entry; difficulty its third when video and sound show.
const option = (...path) => [...menu, ...down(3), ...enter(), ...path.flatMap((at) => [...down(at), ...enter()])];

export const scenarios = {
  intro: run(330),
  menu: [...menu, ...down(9), ...keys('ArrowUp', 3), ...down(2), ...enter(), ...key('Escape'), ...down(1), ...enter(), ...down(1), ...enter(),
    ...down(4), ...run(30), ...keys('Tab', 3)],
  help: [...menu, ...down(2), ...enter(40), ...key('Escape', 5), ...down(1), ...run(5)],
  scenes: [...newGame(0), ...run(400), ...key('Space', 40), ...key('Space', 200), ...enter(40), ...run(100), ...key('Space', 100), ...enter(40),
    ...run(120), ...hold(16, 30), ...hold(8, 40)],
  pause: [...newGame(0), ...run(60), ...key('KeyP', 120), ...key('KeyP', 20), ...key('F1', 30), ...key('F1', 30), ...enter(30), ...enter(30),
    ...hold(8, 20), ...key('KeyP', 90), ...hold(8, 10), ...key('KeyP', 30), ...hold(4, 20), ...key('F1', 10), ...key('Escape', 10), ...key('Escape', 40),
    ...run(20)],
  // Level 1 of Milan B. is played with the clock running until it kills.
  gameover: [...newGame(1), ...hold(8, 30), ...hold(20, 40), ...hold(4, 100), ...run(2000), ...key('Escape', 30)],
  again: [...newGame(1), ...run(1800), ...enter(60), ...hold(8, 40), ...run(600)],
  save: [...menu, ...down(1), ...enter(), ...enter(3), ...enter(60), ...enter(60), ...key('Escape', 30), ...down(5), ...enter(), ...down(1), ...enter(30),
    ...down(4), ...enter(), ...down(1), ...run(10), ...enter(60)],
  settings: [...option(2, 0), ...run(10), ...down(1), ...enter(), ...down(1), ...enter(40), ...hold(8, 200), ...run(200)],
  language: [...option(3, 9), ...run(30), ...down(1), ...enter(), ...enter(3), ...run(300), ...key('Space', 100), ...key('KeyP', 40)],
  russian: [...option(3, 4), ...run(30), ...down(2), ...enter(40)],
  credits: [...menu, ...down(6), ...enter(), ...run(4200)],
  // Sound off and on again from the menu, a level without it, then the credits.
  muted: [...option(1, 1), ...run(20), ...key('Escape'), ...key('Escape'), ...down(6), ...enter(), ...down(1), ...enter(3), ...run(100), ...key('Escape', 40),
    ...down(6), ...enter(), ...run(100), ...key('Space', 30), ...down(3), ...enter(), ...down(1), ...enter(), ...down(0), ...enter(), ...run(40)],
};
