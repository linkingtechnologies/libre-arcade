// SPDX-FileCopyrightText: 1983 Ed Fries
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later AND MIT

// TITLE.SRC: the title, the choice of players and level, and the way into the demonstration.

import * as A from './atari.js';
import * as D from './data.js';
import { BEGIN, Jump, WAIT } from './game.js';

const S = A.TITLESCREEN;

function pointer(m, address) { m[A.TEMP1] = address & 0xff; m[A.TEMP2] = address >> 8; }

function plprint(game) {
  const m = game.ram;
  let y = m[A.PLAYER] ? 0x1d : 0x0e;
  for (let x = 14; x >= 0; x--, y--) m[S + 222 + x] = D.ONEPDAT[y] + 0x20;
}

function plevel(game) {
  const m = game.ram;
  for (let y = 5; y >= 0; y--) m[S + 206 + y] = D.TABLEVEL[y] + 0x20;
  m[S + 212] = m[A.LEVEL] + 0x50;
}

// DEMSTART: a short pause, then the game
function* start(game) {
  game.env.mark('DEMSTART');
  yield* game.wait3(15);
  throw new Jump(BEGIN);
}

// SCHECK of the title: START or the trigger play, SELECT changes the players, OPTION the level
function* check(game) {
  const m = game.ram;
  if (!(game.read(A.CONSOL) & 1) || !game.read(A.STRIG)) {
    m[A.DEMOFLAG] = 0;
    game.poke(7, 0xa2);
    yield* start(game);
  }
  if (!(game.read(A.CONSOL) & 2)) {
    m[A.PLAYER] ^= 1;
    plprint(game);
    yield* game.wait3(30);
    return false;
  }
  if (!(game.read(A.CONSOL) & 4)) {
    m[A.LEVEL]++;
    if (m[A.LEVEL] === 10) m[A.LEVEL] = 0;
    return true;                                 // JMP TITLE2
  }
  return false;
}

// wait on system timer 3 while watching the console
function* waitWatching(game, frames) {
  const m = game.ram;
  m[A.TIMER3] = frames; m[A.TIMER3 + 1] = 0; m[A.TIMER3FLAG] = frames;
  for (;;) {
    if (yield* check(game)) return true;
    game.env.waiting();
    if (!m[A.TIMER3FLAG]) return false;
    yield WAIT;
  }
}

export function* title(game) {
  const m = game.ram;
  game.env.mark('TITLE');
  game.gractl = 0;
  game.poke(8, 0);
  m[A.VBIPL] = D.NOTES_ADDRESS & 0xff; m[A.VBIPL]--; m[A.VBIPL + 1] = D.NOTES_ADDRESS >> 8;
  for (let x = 4; x >= 0; x--) m[A.COLORS + 4 + x] = D.COLDAT[x];
  m[A.VBRYTH] = 1; m[A.VBENABLE] = 1; m[A.VBIDEL] = 1;
  game.vbiInstalled = true;
  game.poke(7, 0xa8);
  game.poke(8, 0);

  title2: for (;;) {
    game.env.mark('TITLE2');
    for (let row = 0; row < 12; row++) m.fill(0, S + row * 20, S + row * 20 + 26);
    pointer(m, S + 240);                        // where the erase loop leaves its pointer
    m[A.DLBASE] = D.TITLELIST_ADDRESS & 0xff; m[A.DLBASE + 1] = D.TITLELIST_ADDRESS >> 8;
    m[A.CHBASE] = 0xbc;
    plevel(game);
    for (let x = 8; x >= 0; x--) m[S + 45 + x] = D.ANTDAT[x] + 0x20;
    plprint(game);
    m[A.TEMP1] = (game.read(A.RANDOM) & 3) + 0x30;
    do {                                          // HDELAY: the colours go round
      game.env.mark('HDELAY');
      yield 163850;
      const last = m[A.COLORS + 7];
      m[A.TEMP2] = last;
      for (let x = 2; x >= 0; x--) m[A.COLORS + 5 + x] = m[A.COLORS + 4 + x];
      m[A.COLORS + 4] = last;
      if (yield* check(game)) continue title2;
      m[A.TEMP1]--;
    } while (!(m[A.TEMP1] & 0x80));

    pointer(m, S + 102);
    for (let y = 13; y >= 0; y--) m[S + 102 + y] = D.EDDAT[y] + 0x20;
    if (yield* waitWatching(game, 120)) continue;
    game.env.mark('COPLOOP');
    for (let y = 14; y >= 0; y--) m[S + 142 + y] = D.COPDAT[y] + 0x60;
    for (let y = 8; y >= 0; y--) m[S + 185 + y] = D.ROMDAT[y] + 0xa0;
    pointer(m, S + 185);
    if (yield* waitWatching(game, 0xf0)) continue;
    m[A.DEMOFLAG] = 5;
    yield* start(game);
  }
}
