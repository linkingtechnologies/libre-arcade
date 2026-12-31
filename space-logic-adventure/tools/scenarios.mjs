// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The games the port and the original both play. Each is { name, script, end, dump }: the script in the form of
// tools/oracle/hook.cpp, the number of frames, and the frames whose pictures are kept whole.

import { solve } from './solve.mjs';

// SFML frames: the countdown takes 3 seconds, the closing message 1.5.
const COUNTDOWN = 185;
const CLOSING = 100;

class Script {
  constructor() {
    this.lines = [];
    this.at = 5;
    this.marks = [];
  }

  key(name, wait = 4) {
    this.lines.push(`${this.at} key ${name}`);
    this.at += wait;
    return this;
  }

  type(word) {
    for (const character of word) {
      this.lines.push(`${this.at} text ${character.charCodeAt(0)}`);
      this.at += 2;
    }
    return this;
  }

  wait(frames) {
    this.at += frames;
    return this;
  }

  // Keeps the picture shown now.
  look() {
    this.marks.push(this.at - 1);
    return this;
  }

  done(name, extra = 30) {
    return { name, script: `${this.lines.join('\n')}\n`, end: this.at + extra, dump: this.marks };
  }
}

// From the menu as it starts: go to "enter level code", type it and press Enter.
const enterCode = (s, code) => s.key('Down').type(code).key('Return', 10);

export function scenarios(levels) {
  const solutions = levels.map((level) => solve(level.text, level.lifetime));
  const list = [];

  // The whole game, from the menu to the last screen and back.
  const game = new Script().wait(10).look().key('Return', 10);
  solutions.forEach((solution) => {
    game.look().key('Return', 30).look().wait(COUNTDOWN - 30).look();
    solution.forEach(({ key, frames }, i) => {
      game.key(key, frames);
      if (i % 5 === 4) game.look();
    });
    game.wait(20).look().wait(CLOSING - 20);
  });
  game.look().key('Return', 10).look();
  list.push(game.done('whole-game'));

  const menu = new Script().wait(5).look()
    .key('Down').look().key('Down').look().key('Down').key('Down').look()
    .key('Down').look().key('Up').look().type('abc12').look().key('BackSpace').look()
    .key('Up').look().key('Down').look().type('nope').look().key('Return').look().type('turns').key('Return', 10).look()
    .key('Escape', 10).look().key('Down').key('Up').look().key('Escape').look().key('Up').key('Up').key('Up').look()
    .key('Return', 10).look().key('Escape', 10).key('Escape').look().key('Space', 20);
  list.push(menu.done('menu'));

  // The credits scroll to their end by themselves, then are left with Escape.
  const credits = new Script().key('Down').key('Down').key('Return', 1);
  for (let i = 0; i < 22; i++) credits.wait(100).look();
  credits.wait(100).look().key('Return', 30).key('Escape', 10).look().key('Return', 60).look();
  list.push(credits.done('credits'));

  // Standing still until the tile is gone, trying again, leaving in every state.
  const lose = new Script().key('Return', 10).key('Return', COUNTDOWN).key('Up', 20).look().wait(40).look()
    .wait(30).look().wait(40).look().wait(80).look().key('Return', 10).look()
    .key('Escape', 10).look().key('Return', 10).key('Return', 60).look().key('Escape', 10).look()
    .key('Return', 10).key('Return', COUNTDOWN).key('Escape', 10).look().key('Down').look();
  list.push(lose.done('lose-and-leave'));

  // Every level by its code, then keys at random.
  let seed = 12345;
  const random = (n) => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return (seed >>> 16) % n;
  };
  const keys = ['Up', 'Up', 'Up', 'Down', 'Left', 'Right', 'W', 'A', 'S', 'D', 'Return', 'Space'];
  levels.forEach((level, index) => {
    for (let game = 0; game < 3; game++) {
      const s = enterCode(new Script(), level.code).look().key('Return', COUNTDOWN).look();
      const solution = solutions[index];
      // Part of the way along the solution, then anything.
      const along = Math.floor(solution.length * game / 3);
      for (const { key, frames } of solution.slice(0, along)) s.key(key, frames);
      s.look();
      for (let i = 0; i < 120; i++) {
        s.key(keys[random(keys.length)], 1 + random(14));
        if (i % 12 === 11) s.look();
      }
      list.push(s.done(`level-${index + 1}-random-${game + 1}`, 120));
    }
  });
  return { list, solutions };
}
