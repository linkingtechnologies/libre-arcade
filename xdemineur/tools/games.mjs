// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Random games, reproducible from a fixed seed. The player peeks at the mines
// most of the time, so that games reach a win as well as a loss.

import { FLAGGED, HIDDEN, PLAYING, UNCOVERED } from '../public/src/demineur.js';
import { glibcRand } from '../public/src/rand.js';

const SIZES = [
  [16, 30, 0], [16, 30, 99], [16, 30, 200], [16, 30, 300], [16, 30, 9999],
  [16, 12, 0], [1, 12, 0], [2, 13, 3], [9, 17, 0], [24, 40, 0], [31, 47, 250], [4, 12, 1],
];

export function generate(session, games, batch = 0) {
  const rand = glibcRand(20261229 + batch);
  const pick = (n) => rand() % n;
  const commands = [];
  const lines = [];
  const tally = { won: 0, lost: 0, unfinished: 0 };
  const send = (command) => {
    commands.push(command);
    lines.push(session.send(command));
  };
  for (const seed of [0, 1, 2, 1000, 1798000000, 2147483647, 2147483648, 4294967295]) send(`rand ${seed} 400`);

  for (let g = 0; g < games; g++) {
    const [rows, columns, mines] = SIZES[g % SIZES.length];
    send(g % 5 === 4 && g >= SIZES.length ? 'again' : `new ${rand()} ${rows} ${columns} ${mines}`);
    const careless = [0, 2, 20, 200][g % 4]; // chance in 1000 of a blind move
    let moves = 0;
    while (session.game.state === PLAYING && moves++ < 4000) {
      const game = session.game;
      const open = [];
      const numbers = [];
      for (let r = 1; r <= game.rows; r++) {
        for (let c = 1; c <= game.columns; c++) {
          const s = game.board[r][c];
          if (s.state !== UNCOVERED) { if (!(s.mine && s.state === FLAGGED)) open.push([r, c, s]); }
          else if (game.canClear(r, c)) numbers.push([r, c]);
        }
      }
      if (numbers.length && pick(4) === 0) {
        const [r, c] = numbers[pick(numbers.length)];
        send(`c ${r} ${c}`);
      } else if (open.length === 0) {
        break;
      } else {
        const [r, c, s] = open[pick(open.length)];
        if (pick(1000) < careless) send(`${'ummc'[pick(4)]} ${r} ${c}`);
        else if (s.mine) send(`m ${r} ${c}`);
        else send(s.state === HIDDEN ? `u ${r} ${c}` : `m ${r} ${c}`);
      }
    }
    tally[session.game.state === PLAYING ? 'unfinished' : session.game.state]++;
  }
  return { commands, lines, tally };
}
