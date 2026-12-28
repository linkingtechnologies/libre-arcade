// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// What the port runs on: frames of 1/60 s, the processor time each one offers, the vertical blank
// with the system timers and the music, input, random numbers and collisions.

import * as A from './atari.js';
import { Game, WAIT } from './game.js';
import { render, WIDTH, HEIGHT } from './antic.js';

export const FRAMES_PER_SECOND = 59.92;
const FRAME_CYCLES = 262 * 114, REFRESH = 262 * 9, PM_DMA = 5 * HEIGHT, PER_INTERRUPT = 70, VBI = 1170;   // VBI: the operating system's share, set on Altirra's speed

export class Machine {
  constructor({ seed = Date.now(), sound = null } = {}) {
    this.seed = seed >>> 0 || 1;
    this.sound = sound;                       // (register, value, moment in the frame) for the sound chip
    this.moment = 0;                          // how far into the frame the program is, 0 to 1
    this.polled = { console: false, fire: false };   // what the program looked at in this frame
    this.input = { stick: 15, stick2: 15, fire: false, fire2: false, console: 0 };
    this.hits = new Uint8Array(16);
    this.picture = new Uint8Array(WIDTH * HEIGHT);
    this.game = new Game(this);
    this.program = this.game.run();
    this.debt = 0;
    this.available = 20000;
    this.latched = { dl: 0, chbase: 0xe0, dmactl: 0x22, prior: 0, colors: new Uint8Array(9) };
    this.latch();
  }

  // ---- what the game asks of the outside --------------------------------------------------
  read(address) {
    const i = this.input;
    switch (address) {
      case A.STICK: return i.stick;
      case A.STICK + 1: return i.stick2;
      case A.STRIG: this.polled.fire = true; return i.fire ? 0 : 1;
      case A.STRIG + 1: this.polled.fire = true; return i.fire2 ? 0 : 1;
      case A.CONSOL: this.polled.console = true; return 7 & ~i.console;
      case A.RANDOM:
        this.seed = (Math.imul(this.seed, 1103515245) + 12345) >>> 0;
        return (this.seed >>> 16) & 255;
      default: return this.hits[address - 0xd000];
    }
  }
  hitclr() { this.hits.fill(0); }
  mark() {}
  waiting() {}
  audio(register, value) { if (this.sound) this.sound(register, value, this.moment); }
  music(register, value) { this.audio(register, value); }

  // ---- the frame ----------------------------------------------------------------------------
  latch() {
    const m = this.game.ram, l = this.latched;
    l.dl = m[A.DLBASE] | m[A.DLBASE + 1] << 8;
    l.chbase = m[A.CHBASE];
    l.dmactl = m[A.DMACTL];
    l.prior = m[A.PRIOR];
    l.colors.set(m.subarray(A.COLORS, A.COLORS + 9));
  }

  vblank() {
    const game = this.game, m = game.ram;
    this.latch();
    for (const timer of [A.TIMER2, A.TIMER3]) {
      let v = m[timer] | m[timer + 1] << 8;
      if (!v) continue;
      v--; m[timer] = v & 0xff; m[timer + 1] = v >> 8;
      if (v) continue;
      if (timer === A.TIMER3) m[A.TIMER3FLAG] = 0;
      else game.bonuser();
    }
    if (game.vbiInstalled) game.vbirout();
  }

  // one frame: run the program for the time it offers, draw, then the vertical blank
  frame() {
    this.polled.console = this.polled.fire = false;
    let budget = this.available - this.debt;
    while (budget > 0) {
      this.moment = Math.max(0, 1 - budget / this.available);
      const { value } = this.program.next();
      if (value === WAIT) { budget = 0; break; }
      budget -= value;
    }
    this.debt = budget < 0 ? -budget : 0;
    const { dma, interrupts } = render(this.game.ram, this.latched, this.game.hpos, this.game.gractl, this.picture, this.hits);
    this.available = FRAME_CYCLES - REFRESH - dma - (this.latched.dmactl & 0x0c ? PM_DMA : 0) - interrupts * PER_INTERRUPT - VBI;
    this.moment = 1;
    this.vblank();
    return this.picture;
  }
}
