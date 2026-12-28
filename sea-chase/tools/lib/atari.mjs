// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Just enough of an Atari 8-bit computer to run Sea Chase's cartridge: 6502, ANTIC modes 4/5/6/7 with
// display list interrupts, GTIA players, missiles and collision registers, and the few operating system
// services the game uses (vertical blank with its clock, shadows and timers, SETVBV, XITVBV, SIOINV).
// No Atari ROM is used: font.mjs stands in for the ROM character set. POKEY is not sounded, only logged.
// Grew out of the machine written for Ant-Eater's M0.
//
// What is approximate: cycles per scan line (no exact DMA stealing), RANDOM (a seeded generator, not
// POKEY's polynomial), the palette, and the vertical blank routine, which runs in no time at all.
import { Cpu6502 } from './mos6502.mjs';
import { romFont } from './font.mjs';
import { png } from './png.mjs';
import { rgb } from '../../public/src/palette.js';

export { rgb };
export const WIDTH = 160, HEIGHT = 240;
const TOP = 8;                      // scan line of the first displayed line
const LEFT = 48;                    // colour clock of the left edge of the normal playfield
const ENTRY = 0xa000;               // the cartridge's start address
const SETVBV = 0xe45c, XITVBV = 0xe462, SIOINV = 0xe465;

export function createMachine(image, { seed = 1 } = {}) {
  const ram = new Uint8Array(65536);
  const reg = new Uint8Array(65536);        // last value written to each hardware register
  const font = romFont();
  const coll = { mpf: [0, 0, 0, 0], ppf: [0, 0, 0, 0], mpl: [0, 0, 0, 0], ppl: [0, 0, 0, 0] };
  const frame = new Uint8Array(WIDTH * HEIGHT);   // Atari colour bytes
  let wsync = false, nmist = 0, consol = 7, random = seed >>> 0 || 1;
  const machine = { ram, reg, coll, frame, frames: 0, pokey: [], logPokey: false, beforeVblank: null };

  const bus = {
    read(a) {
      if (a >= 0xa000 && a < 0xc000) return image[a - 0xa000];
      if (a >= 0xe000 && a < 0xe400) return font[a - 0xe000];
      if (a >= 0xd000 && a < 0xd020) {
        if (a < 0xd004) return coll.mpf[a - 0xd000];
        if (a < 0xd008) return coll.ppf[a - 0xd004];
        if (a < 0xd00c) return coll.mpl[a - 0xd008];
        if (a < 0xd010) return coll.ppl[a - 0xd00c];
        return a === 0xd01f ? consol : 1;
      }
      if (a === 0xd20a) { random = (Math.imul(random, 1103515245) + 12345) >>> 0; return (random >>> 16) & 255; }
      if (a === 0xd40b) return machine.line >> 1;
      if (a === 0xd40f) return nmist;
      if (a === 0xd40e) return 0xff;
      return ram[a];
    },
    write(a, v) {
      if (a >= 0xa000 && a < 0xc000) return;         // cartridge ROM
      if (a >= 0xd000) {
        reg[a] = v;
        if (a === 0xd40a) wsync = true;
        if (a === 0xd40f) nmist = 0;
        if (a === 0xd01e) for (const k of Object.values(coll)) k.fill(0);
        if (machine.logPokey && a >= 0xd200 && a < 0xd210) machine.pokey.push([machine.frames, a - 0xd200, v]);
        return;
      }
      ram[a] = v;
    },
  };
  const cpu = new Cpu6502(bus);
  machine.cpu = cpu;
  machine.line = 0;

  function rts() { const lo = cpu.pull(), hi = cpu.pull(); cpu.pc = ((hi << 8 | lo) + 1) & 0xffff; }
  function step() {
    if (cpu.pc === SETVBV) { ram[0x0224] = cpu.y; ram[0x0225] = cpu.x; rts(); return 6; }
    if (cpu.pc === SIOINV) { rts(); return 6; }
    const before = cpu.cycles;
    cpu.step();
    return cpu.cycles - before;
  }

  // run a vertical blank routine of the game to its end, then give the processor back untouched
  function callRoutine(address) {
    const saved = [cpu.pc, cpu.sp, cpu.a, cpu.x, cpu.y, cpu.p];
    const SENTINEL = 0x0111;
    cpu.push((SENTINEL - 1) >> 8); cpu.push((SENTINEL - 1) & 255);
    cpu.pc = address;
    let steps = 0;
    while (cpu.pc !== SENTINEL && cpu.pc !== XITVBV) {
      step();
      if (++steps > 200000) throw new Error(`vertical blank routine at $${address.toString(16)} did not return`);
    }
    [cpu.pc, cpu.sp, cpu.a, cpu.x, cpu.y] = saved;
    cpu.setP(saved[5]);
  }

  function vblank() {
    nmist |= 0x40;
    if (!(reg[0xd40e] & 0x40)) return;
    for (let a = 0x14; a >= 0x12; a--) { ram[a] = (ram[a] + 1) & 255; if (ram[a]) break; }   // RTCLOK
    reg[0xd400] = ram[0x022f]; reg[0xd402] = ram[0x0230]; reg[0xd403] = ram[0x0231]; reg[0xd409] = ram[0x02f4];
    reg[0xd01b] = ram[0x026f];
    for (let i = 0; i < 9; i++) reg[0xd012 + i] = ram[0x02c0 + i];
    for (const timer of [0x0218, 0x021a, 0x021c]) {                                         // CDTMV1-3
      let v = ram[timer] | ram[timer + 1] << 8;
      if (!v) continue;
      v--; ram[timer] = v & 255; ram[timer + 1] = v >> 8;
      if (v) continue;
      if (timer === 0x021c) ram[0x022a] = 0;
      else { const vector = timer === 0x0218 ? 0x0226 : 0x0228; callRoutine(ram[vector] | ram[vector + 1] << 8); }
    }
    const deferred = ram[0x0224] | ram[0x0225] << 8;
    if (deferred) callRoutine(deferred);
  }

  // ---- display ----------------------------------------------------------------------------
  let dl = 0, mode = null, row = 0, screen = 0, jvb = false;
  const dlByte = () => { const v = bus.read(dl); dl = (dl + 1) & 0xffff; return v; };
  const MODES = { 4: [8, 40], 5: [16, 40], 6: [8, 20], 7: [16, 20] };   // scan lines, characters

  function nextModeLine() {
    const op = dlByte(), m = op & 15;
    if (m === 0) return { m: 0, h: ((op >> 4) & 7) + 1, dli: op & 128 };
    if (m === 1) { dl = bus.read(dl) | bus.read((dl + 1) & 0xffff) << 8; if (op & 64) jvb = true; return { m: 0, h: 1, dli: op & 128 }; }
    if (op & 64) { screen = dlByte(); screen |= dlByte() << 8; }
    if (!MODES[m]) throw new Error(`ANTIC mode ${m} is not implemented`);
    const [h, n] = MODES[m];
    const next = { m, h, n, at: screen, dli: op & 128 };
    screen += n;
    return next;
  }

  const who = new Uint8Array(256), mis = new Uint8Array(256);   // one bit per player or missile, by colour clock
  const field = new Int8Array(WIDTH), color = new Uint8Array(WIDTH);

  function renderPlayfield() {
    const pf = [reg[0xd016], reg[0xd017], reg[0xd018], reg[0xd019]];
    color.fill(reg[0xd01a]); field.fill(-1);
    if (!mode || !mode.m) return;
    const chbase = reg[0xd409] << 8;
    const sub = mode.h === 16 ? row >> 1 : row;
    for (let c = 0; c < mode.n; c++) {
      const ch = bus.read(mode.at + c);
      if (mode.m < 6) {                                   // four colours, pixels two colour clocks wide
        const bits = bus.read((chbase & 0xfc00) + (ch & 127) * 8 + sub);
        for (let i = 0; i < 4; i++) {
          let v = (bits >> (6 - 2 * i)) & 3;
          if (!v) continue;
          v = v === 3 && ch & 128 ? 3 : v - 1;
          const x = c * 4 + i * 2;
          color[x] = color[x + 1] = pf[v]; field[x] = field[x + 1] = v;
        }
      } else {                                            // one colour per character, from its top two bits
        const bits = bus.read((chbase & 0xfe00) + (ch & 63) * 8 + sub), v = ch >> 6;
        for (let i = 0; i < 8; i++) if (bits & (128 >> i)) { color[c * 8 + i] = pf[v]; field[c * 8 + i] = v; }
      }
    }
  }

  // PRIOR: whether player p is drawn over the playfield colour under it (-1 where there is background).
  // The game uses 2: players 0 and 1 in front of the playfield, players 2 and 3 behind it.
  function inFront(p, under) {
    if (under < 0) return true;
    const prior = reg[0xd01b];
    if (prior & 1) return true;
    if (prior & 2) return p < 2;
    if (prior & 4) return false;
    if (prior & 8) return under >= 2;
    return true;
  }

  function renderObjects(scan) {
    const dma = reg[0xd400], gractl = reg[0xd01d];
    const base = (reg[0xd407] & 0xf8) << 8;               // single line resolution, the only one used
    const players = gractl & 2 && dma & 8, missiles = gractl & 1 && dma & 0x0c;
    if (!players && !missiles) return;
    who.fill(0); mis.fill(0);
    for (let p = 0; p < 4; p++) {
      if (players) {
        const bits = ram[base + 0x400 + p * 0x100 + scan], x = reg[0xd000 + p];
        for (let i = 0; i < 8; i++) if (bits & (128 >> i) && x + i < 256) who[x + i] |= 1 << p;
      }
      if (missiles) {
        const bits = (ram[base + 0x300 + scan] >> (p * 2)) & 3, x = reg[0xd004 + p];
        for (let i = 0; i < 2; i++) if (bits & (2 >> i) && x + i < 256) mis[x + i] |= 1 << p;
      }
    }
    const fifth = reg[0xd01b] & 0x10;
    for (let h = 34; h < 222; h++) {                      // outside this the beam is blanked: no collisions
      if (!(who[h] | mis[h])) continue;
      const x = h - LEFT, under = x >= 0 && x < WIDTH ? field[x] : -1;
      for (let p = 0; p < 4; p++) {
        if (who[h] & (1 << p)) { if (under >= 0) coll.ppf[p] |= 1 << under; coll.ppl[p] |= who[h] & ~(1 << p); }
        if (mis[h] & (1 << p)) { if (under >= 0) coll.mpf[p] |= 1 << under; coll.mpl[p] |= who[h]; }
      }
      if (x < 0 || x >= WIDTH) continue;
      if (mis[h] && fifth) color[x] = reg[0xd019];
      const shown = who[h] | (fifth ? 0 : mis[h]);
      if (!shown) continue;
      const p = 31 - Math.clz32(shown & -shown);         // the lowest numbered one wins
      if (inFront(p, under)) color[x] = reg[0xd012 + p];
    }
  }

  function runFrame() {
    let pendingDli = false;
    mode = null; row = 0; jvb = false; dl = reg[0xd402] | reg[0xd403] << 8;
    let debt = 0;
    for (let line = 0; line < 262; line++) {
      machine.line = line;
      const y = line - TOP;
      if (line === TOP + HEIGHT) { machine.beforeVblank?.(); vblank(); }
      const visible = y >= 0 && y < HEIGHT;
      if (visible) {
        if (!jvb && (reg[0xd400] & 0x20) && (!mode || row >= mode.h)) { mode = nextModeLine(); row = 0; }
        if (mode && row === mode.h - 1 && mode.dli && reg[0xd40e] & 0x80 && !jvb) pendingDli = true;
      }
      // WSYNC lets the processor go near the end of a line: what it does there comes before the next
      // line's interrupt
      if (wsync) {
        let spare = 9;
        wsync = false;
        while (spare > 0 && !wsync) spare -= step();
        if (!wsync) debt = -spare;
      }
      if (pendingDli) {
        pendingDli = false;
        cpu.push(cpu.pc >> 8); cpu.push(cpu.pc & 255); cpu.push(cpu.p);
        cpu.pc = ram[0x0200] | ram[0x0201] << 8;
      }
      let budget = (visible ? 85 : 105) - debt;
      if (wsync) budget = 0;          // it waited again already
      while (budget > 0 && !wsync) budget -= step();
      debt = wsync ? 0 : -budget;
      if (visible) {
        renderPlayfield();
        renderObjects(line);
        frame.set(color, y * WIDTH);
        if (mode && !jvb) row++; else if (jvb) mode = null;
      }
    }
    machine.frames++;
  }

  // input: stick = the STICK0 value (bits low when pushed: 1 up, 2 down, 4 left, 8 right), fire, and
  // console = the console keys held (1 START, 2 SELECT, 4 OPTION).
  machine.run = (count, input = {}) => {
    for (let i = 0; i < count; i++) {
      ram[0x0278] = input.stick ?? 15;
      ram[0x0284] = input.fire ? 0 : 1;
      consol = 7 & ~(input.console ?? 0);
      runFrame();
    }
  };
  // run until the condition holds, returning the number of frames it took
  machine.until = (condition, limit, input) => {
    for (let i = 0; i <= limit; i++) {
      if (condition()) return i;
      machine.run(1, input);
    }
    throw new Error(`condition not met in ${limit} frames`);
  };
  machine.screenshot = (file) => {
    const W = WIDTH * 4, H = HEIGHT * 2, out = Buffer.alloc(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out.set(rgb(frame[(y >> 1) * WIDTH + (x >> 2)]), (y * W + x) * 3);
    png(file, W, H, out);
  };

  // power on, as far as the cartridge can tell
  ram[0x022f] = 0x22; ram[0x02f4] = 0xe0; ram[0x0278] = ram[0x0279] = 15; ram[0x0284] = ram[0x0285] = 1;
  reg[0xd40e] = 0x40; reg[0xd409] = 0xe0;
  cpu.pc = ENTRY; cpu.sp = 0xff;
  return machine;
}

