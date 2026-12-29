#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Writes screenshots/: the port's window (identical to the original's, see
// tools/frames.mjs), twice the size, on games played by a small player that
// reads the numbers and peeks at the board when they are not enough.

import { mkdirSync, writeFileSync } from 'node:fs';
import { FLAGGED, HIDDEN, PLAYING, UNCOVERED } from '../public/src/demineur.js';
import { glibcRand } from '../public/src/rand.js';
import { createView } from '../public/src/view.js';
import { png, rgb } from './pictures.mjs';

const OUT = new URL('../screenshots/', import.meta.url);
mkdirSync(OUT, { recursive: true });

function play(view, share) {
  const { game } = view;
  const cells = [];
  for (let r = 1; r <= game.rows; r++) for (let c = 1; c <= game.columns; c++) cells.push([r, c]);
  const safe = cells.filter(([r, c]) => !game.board[r][c].mine).length;
  const open = () => cells.filter(([r, c]) => game.board[r][c].state === UNCOVERED).length;
  const click = (button, r, c) => {
    const [x, y] = view.centre(r, c);
    view.press(button, x, y);
    view.release(x, y);
  };
  const around = (r, c) => cells.filter(([a, b]) => Math.abs(a - r) <= 1 && Math.abs(b - c) <= 1);
  while (game.state === PLAYING && open() < share * safe) {
    let moved = false;
    for (const [r, c] of cells) {
      const s = game.board[r][c];
      if (s.state !== UNCOVERED || !s.around || open() >= share * safe) continue;
      const near = around(r, c).map(([a, b]) => [a, b, game.board[a][b].state]);
      const closed = near.filter((n) => n[2] === HIDDEN || n[2] === FLAGGED);
      if (closed.length === s.around) {
        for (const [a, b, state] of closed) if (state === HIDDEN) { click(3, a, b); moved = true; }
      } else if (game.canClear(r, c)) { click(2, r, c); moved = true; }
    }
    if (!moved) {
      // next to what is open, as a player would
      const hidden = cells.filter(([r, c]) => !game.board[r][c].mine && game.board[r][c].state === HIDDEN);
      const next = hidden.find(([r, c]) => around(r, c).some(([a, b]) => game.board[a][b].state === UNCOVERED)) ?? hidden[0];
      if (!next) break;
      click(1, ...next);
    }
  }
  if (share >= 1) {
    for (const [r, c] of cells) if (game.board[r][c].mine && game.board[r][c].state === HIDDEN) click(3, r, c);
  }
  return { cells, click };
}

function save(name, view, seconds) {
  for (let i = 0; i < seconds; i++) view.tick();
  const { width, height, data } = view.screen;
  const small = rgb(data);
  const large = Buffer.alloc(small.length * 4);
  for (let y = 0; y < height * 2; y++) {
    for (let x = 0; x < width * 2; x++) {
      const from = ((y >> 1) * width + (x >> 1)) * 3;
      small.copy(large, (y * width * 2 + x) * 3, from, from + 3);
    }
  }
  writeFileSync(new URL(name, OUT), png(large, width * 2, height * 2));
  console.log(name, view.game.state);
}

const start = (options) => {
  const view = createView({ rand: glibcRand(options.seed), ...options });
  view.visible(true);
  return view;
};

const inPlay = start({ seed: 1000 });
play(inPlay, 0.55);
save('01-in-play.png', inPlay, 87);

const won = start({ seed: 1000 });
play(won, 1);
save('02-won.png', won, 214);

const lost = start({ seed: 1798 });
const { cells, click } = play(lost, 0.5);
const flagged = cells.find(([r, c]) => !lost.game.board[r][c].mine && lost.game.board[r][c].state === HIDDEN);
click(3, ...flagged);
click(1, ...cells.find(([r, c]) => lost.game.board[r][c].mine && lost.game.board[r][c].state === HIDDEN));
save('03-lost.png', lost, 62);
