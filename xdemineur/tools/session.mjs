// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Runs the port under the same commands as tools/oracle/driver.c and prints
// the same state lines. Used by tools/compare.mjs and by the tests.

import { createGame, PLAYING, WON } from '../public/src/demineur.js';
import { glibcRand } from '../public/src/rand.js';

export function createSession() {
  let game;
  let calls = '';
  const host = {
    square: (row, column) => { calls += `${row},${column};`; },
    display: () => { calls += 'display;'; },
    face: () => { calls += 'face;'; },
  };

  function report() {
    let squares = '';
    for (let row = 1; row <= game.rows; row++) {
      for (let column = 1; column <= game.columns; column++) {
        const s = game.board[row][column];
        squares += String.fromCharCode(48 + s.state + 4 * s.mine + 8 * s.around);
      }
    }
    const state = game.state === PLAYING ? 'P' : game.state === WON ? 'W' : 'L';
    const line = `${state} ${game.boardMines} ${game.mines} ${squares} ${calls}`;
    calls = '';
    return line;
  }

  return {
    get game() { return game; },
    send(command) {
      const [name, ...args] = command.split(' ');
      const n = args.map(Number);
      if (name === 'rand') {
        const rand = glibcRand(n[0]);
        return Array.from({ length: n[1] }, () => `${rand()} `).join('');
      }
      if (name === 'new') {
        calls = '';
        game = createGame({ rand: glibcRand(n[0]), rows: n[1], columns: n[2], mines: n[3], host });
      } else if (name === 'again') {
        calls = '';
        game.newGame();
      } else if (name === 'u') game.uncover(n[0], n[1]);
      else if (name === 'm') game.mark(n[0], n[1]);
      else if (name === 'c') game.chord(n[0], n[1]);
      return report();
    },
  };
}
