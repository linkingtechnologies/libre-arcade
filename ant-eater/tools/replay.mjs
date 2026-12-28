// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Runs the port against a tape recorded from the reference machine and says where they part.
// Needs no cartridge: the tape carries the random numbers, the collisions, the input, the moments of
// the one-second timer and, at every checkpoint, a picture of the reference's memory.
//
// Tape items: ['r', address, value]  a read of RANDOM or of a collision register
//             ['B']                  system timer 2 fired (BONUSER)
//             ['i', input]           the input changes
//             ['p', address, value]  the scenario writes to memory
//             ['a', register, value] a write to the sound chip
//             ['c', name, expected, picture?, collisions?]  a checkpoint: the memory, and at some of
//             them the picture and the collision registers; each a CRC or the bytes themselves

import { Game } from '../public/src/game.js';
import { render, WIDTH, HEIGHT } from '../public/src/antic.js';
import * as A from '../public/src/atari.js';

export const CHECKPOINTS = ['BEGIN', 'NEXTANT', 'MAINLOOP', 'SETDONE', 'ANTDEAD', 'GAMEOVER', 'RFALL', 'DEDEAT', 'EGSPLOSION', 'TITLE', 'TITLE2', 'HDELAY', 'DEMSTART'];

// what is compared: [from, to) of memory, then the eight horizontal positions
export const REGIONS = [
  [0x0080, 0x00bf], [0x00c0, 0x00f1], [0x00f3, 0x00fe],          // variables (not the DLI and music counters)
  [0x022f, 0x0232], [0x026f, 0x0270], [0x02c0, 0x02c9], [0x02f4, 0x02f5],   // display shadows
  [0x0569, 0x056a], [0x05c0, 0x05c3], [0x05e0, 0x05e1],          // level, high score, players
  [0x0600, 0x0700], [0x1000, 0x10f1],                            // status line, title screen
  [0x1840, 0x1bb0], [0x1c40, 0x1fb0],                            // the two boards
  [0x2300, 0x2800], [0x2a00, 0x2c00],                            // players and missiles, character set
];

export const SIZE = REGIONS.reduce((n, [a, b]) => n + b - a, 8);

export function snapshot(ram, hpos, out = new Uint8Array(SIZE)) {
  let at = 0;
  for (const [a, b] of REGIONS) { out.set(ram.subarray(a, b), at); at += b - a; }
  out.set(hpos, at);
  return out;
}

export function addressAt(index) {
  for (const [a, b] of REGIONS) { if (index < b - a) return a + index; index -= b - a; }
  return `HPOS${index}`;
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

class End extends Error {}
export class Divergence extends Error {
  constructor(message, detail) { super(message); Object.assign(this, detail); }
}

export function replay(tape, { onCheckpoint } = {}) {
  let at = 0, checkpoints = 0, sounds = 0, pictures = 0, idle = 0;
  let input = { stick: 15, stick2: 15, fire: false, fire2: false, console: 0 };
  const now = new Uint8Array(SIZE);
  let game;

  const apply = (item) => {
    if (item?.[0] === 'i') input = item[1];
    else if (item?.[0] === 'p') game.ram[item[1]] = item[2];
    else return false;
    at++;
    return true;
  };
  const drawing = new Uint8Array(WIDTH * HEIGHT), hits = new Uint8Array(16);
  const same = (bytes, expected) => (typeof expected === 'number' ? crc32(bytes) === expected : bytes.every((v, i) => v === expected[i]));
  const comparePicture = (name, [, , , picture, collisions]) => {
    const m = game.ram;
    const latched = { dl: m[0x230] | m[0x231] << 8, chbase: m[0x2f4], dmactl: m[0x22f], prior: m[0x26f], colors: m.subarray(0x2c0, 0x2c9) };
    hits.fill(0);
    render(m, latched, game.hpos, game.gractl, drawing, hits);
    if (!same(drawing, picture)) fail(`the picture differs at ${name}`);
    if (!same(hits, collisions)) fail(`the collisions of the picture differ at ${name}`);
    pictures++;
  };

  const next = () => {
    while (at < tape.length) {
      const item = tape[at];
      if (item[0] === 'B') { at++; game.bonuser(); } else if (!apply(item)) return item;
    }
    throw new End();
  };
  const fail = (message, detail = {}) => { throw new Divergence(`${message} (checkpoint ${checkpoints}, tape item ${at})`, { checkpoints, at, ...detail }); };
  const show = (item) => JSON.stringify(item.slice(0, item[0] === 'c' ? 2 : 3));

  const env = {
    read(address) {
      switch (address) {
        case A.STICK: return input.stick;
        case A.STICK + 1: return input.stick2;
        case A.STRIG: return input.fire ? 0 : 1;
        case A.STRIG + 1: return input.fire2 ? 0 : 1;
        case A.CONSOL: return 7 & ~input.console;
        default: {
          const item = next();
          if (item[0] !== 'r' || item[1] !== address) fail(`the port reads $${address.toString(16)}, the cartridge: ${show(item)}`);
          at++; idle = 0;
          return item[2];
        }
      }
    },
    audio(register, value) {
      const item = next();
      if (item[0] !== 'a' || item[1] !== register || item[2] !== value) fail(`the port writes $D20${register}=${value}, the cartridge: ${show(item)}`);
      at++; sounds++; idle = 0;
    },
    music() {},
    hitclr() {},
    waiting() { game.ram[A.TIMER3FLAG] = 0; },
    mark(name) {
      if (!CHECKPOINTS.includes(name)) return;
      const item = next();
      if (item[0] !== 'c' || item[1] !== name) fail(`the port is at ${name}, the cartridge: ${show(item)}`);
      snapshot(game.ram, game.hpos, now);
      const expected = item[2];
      if (typeof expected === 'number') {
        if (crc32(now) !== expected) fail(`memory differs at ${name}`);
      } else {
        const wrong = [];
        for (let i = 0; i < SIZE; i++) if (now[i] !== expected[i]) wrong.push([addressAt(i), now[i], expected[i]]);
        if (wrong.length) fail(`memory differs at ${name}: ${wrong.length} bytes, first ${wrong.slice(0, 12).map(([a, p, c]) => `$${a.toString(16)} port ${p.toString(16)} cartridge ${c.toString(16)}`).join('; ')}`, { wrong });
      }
      if (item.length > 3) comparePicture(name, item);
      at++; checkpoints++; idle = 0;
      while (apply(tape[at]));                                // from this checkpoint on
      onCheckpoint?.(name, checkpoints, game);
    },
  };

  game = new Game(env);
  const program = game.run();
  try {
    for (;;) {
      program.next();
      if (++idle > 100000) fail('the port no longer follows the tape');
    }
  } catch (error) {
    if (!(error instanceof End)) throw error;
  }
  return { checkpoints, sounds, pictures };
}
