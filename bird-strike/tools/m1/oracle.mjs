// SPDX-License-Identifier: GPL-3.0-only
// The oracle: the released game's own 6502 code, run on tools/m0/machine.mjs with just enough of the operating system.
// Drawing goes through the port's own public/src/vdu.js, so lines and letters are not an independent check; everything the game
// writes into memory by itself is.
import { Machine } from '../m0/machine.mjs';
import { Vdu } from '../../public/src/vdu.js';
import { KEY, MAX_BOMB_BYTES, MUTED, readLine } from '../../public/src/game.js';
import { releaseImage, ENTRY } from './release.mjs';

/** Approximate 6502 cycles (no page-crossing penalty), to see how much of a 20 ms frame a turn of the game takes. */
const CYCLES = (() => {
  const table = new Uint8Array(256).fill(2);
  for (let op = 0; op < 256; op++) {
    const mode = (op >> 2) & 7;
    const group = op & 3;
    if (group === 1) table[op] = [6, 3, 2, 4, 5, 4, 4, 4][mode];
    else if (group === 2) table[op] = [2, 5, 2, 6, 2, 6, 2, 7][mode];
    else table[op] = [2, 3, 2, 4, 2, 4, 2, 4][mode];
  }
  Object.assign(table, { 0x20: 6, 0x60: 6, 0x4c: 3, 0x6c: 5, 0x48: 3, 0x08: 3, 0x68: 4, 0x28: 4, 0x91: 6, 0x99: 5, 0x9d: 5, 0xa2: 2, 0x86: 3, 0x8e: 4 });
  return table;
})();

/**
 * `host` has the same shape as the port's: keyDown, readKey, flushKeys, lineKey, sound, envelope.
 * With `fix` the bomb slot counter stops at 11 slots, as in the port; without it this is the release as it was.
 */
export class Original extends Machine {
  constructor(host, { fix = true } = {}) {
    super(releaseImage());
    this.host = host;
    this.fix = fix;
    this.vdu = new Vdu(this.m);
    this.pc = ENTRY;
    this.s = 0xff;
    this.boundary = null;
    this.cycles = 0;
    this.visited = new Uint8Array(65536); // the addresses of the instructions that have run
  }

  wr(addr, value) {
    let v = value & 0xff;
    const a = addr & 0xffff;
    if (a === 0xfe4e && v === 2) this.boundary = 'vsync'; // the start of the wait for the vertical sync
    if (a >= 0x8000) return;
    if (this.fix && a === 0x1a09 && v > MAX_BOMB_BYTES) v = MAX_BOMB_BYTES;
    super.wr(a, v);
  }

  os(addr) {
    const xy = this.x | (this.y << 8);
    switch (addr) {
      case 0xffee: this.vdu.write(this.a); return true;
      case 0xffe3:
        if (this.a === 13) { this.vdu.write(10); this.vdu.write(13); } else this.vdu.write(this.a);
        return true;
      case 0xfff4: this.osbyte(); return true;
      case 0xfff1:
        if (this.a === 7) {
          if ((this.m[0x20c] | (this.m[0x20d] << 8)) !== MUTED) this.host.sound(this.m.slice(xy, xy + 8));
        } else if (this.a === 8) {
          this.host.envelope(this.m.slice(xy, xy + 14));
        } else if (this.a === 0) {
          const line = readLine(this.m, (c) => this.vdu.write(c), () => this.host.lineKey());
          while (!line.next().done);
          this.c = 0;
        }
        return true;
      default: return false;
    }
  }

  osbyte() {
    if (this.a === 0x81 && this.y === 0xff) { // is a key held?
      const down = this.host.keyDown(this.x);
      if (!down && this.x === KEY.start) this.boundary = 'wait';
      this.x = this.y = down ? 0xff : 0;
    } else if (this.a === 0x81) { // wait for a character
      const c = this.host.readKey();
      if (c === null || c === 82) this.boundary = 'wait';
      this.c = c === null ? 1 : 0;
      this.x = c ?? 0;
      this.y = c === null ? 0xff : 0;
    } else if (this.a === 0x80) { // room in the sound buffer: empty
      this.x = 15;
      this.y = 0;
    } else if (this.a === 21) {
      this.host.flushKeys();
    }
  }

  step() {
    this.visited[this.pc] = 1;
    this.cycles += CYCLES[this.rd(this.pc)];
    super.step();
  }

  /** Runs to the next place where the port yields. */
  tick() {
    this.boundary = null;
    for (let i = 0; !this.boundary; i++) {
      if (i > 5e6) throw new Error(`the original does not come back, pc &${this.pc.toString(16)}`);
      this.step();
    }
    return this.boundary;
  }
}
