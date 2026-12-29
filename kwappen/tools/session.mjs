// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The port answering the commands of tools/oracle/driver.cpp with the same
// text, so that the two can be compared line by line.

import { createGame } from '../public/src/engine.js';
import { glibcRand } from '../public/src/glibc-random.js';
import { insert, place } from '../public/src/highscore.js';
import { ctime, seedFromText } from '../public/src/seed.js';

const utc = (time) => {
  const d = new Date(time * 1000);
  // ctime() in UTC: a Date whose local fields are the UTC ones
  return ctime({
    getDay: () => d.getUTCDay(), getMonth: () => d.getUTCMonth(), getDate: () => d.getUTCDate(),
    getHours: () => d.getUTCHours(), getMinutes: () => d.getUTCMinutes(), getSeconds: () => d.getUTCSeconds(),
    getFullYear: () => d.getUTCFullYear(),
  });
};

export function createSession() {
  let game = null;
  let draws = [];
  let messages = 0;
  let table = [];
  let seconds = 0;
  const events = [];

  function line() {
    const s = game.state;
    const head = [s.status, s.start, s.seconds, s.swap, s.found, s.stein1, s.steinx, s.steiny, s.stein1old,
      s.stein2old, s.spalte1, s.ownRow, s.ownCol, s.ownColor, s.compRow, s.compCol, s.compColor,
      s.reverseColumn, s.textFlag, Number(s.autoShrinkDelay), Number(s.timerActive), Number(s.swapEnabled)];
    let light = '';
    for (let row = 0; row < 12; row++) light += game.threeLight(row) ? '1' : '0';
    return `${head.join(' ')}|${game.cells.join(',')},|${light}|${draws.map((v) => `${v},`).join('')}|${messages}`;
  }

  return {
    get game() { return game; },
    events,
    run(command) {
      const [op, ...rest] = command.split(' ');
      const [a, b, c] = rest.map(Number);
      draws = [];
      events.length = 0;
      if (op === 'G') {
        const rand = glibcRand(seedFromText(utc(a)));
        table = [];
        messages = 0;
        game = createGame({
          rand: () => {
            const v = rand();
            draws.push(v);
            return v;
          },
          autoShrinkDelay: b === 1,
          testHighscore: (time) => place(table, time),
          onEvent: (event) => {
            events.push(event);
            if (event.type === 'lost') messages++;
            if (event.type === 'record') seconds = event.seconds;
          },
        });
        game.paint();
      } else if (op === 'C') game.mousePress(a, b, c);
      else if (op === 'K') game.key(a);
      else if (op === 'R') game.rotate(a);
      else if (op === 'S') game.swapStone();
      else if (op === 'T') game.tick();
      else if (op === 'N') game.newGame();
      else if (op === 'P') game.paint();
      else if (op === 'A') game.toggleAutoShrink();
      else if (op === 'F') game.setBackground(a);
      else if (op === 'W') {
        table = insert(table, seconds, rest[0]);
        game.nextGame();
        return `${line()}|${table.map((e) => `${String(e.seconds).padStart(5)} : ${e.name};`).join('')}`;
      }
      return line();
    },
  };
}
