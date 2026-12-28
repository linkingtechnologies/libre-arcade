// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The reference machine: just enough of an Atari 8-bit computer to run the Ant-Eater cartridge.
// 6502 (m0/lib/mos6502.mjs), ANTIC modes 4, 6 and 7 with display list interrupts and an estimate of
// the cycles its DMA takes, GTIA players, missiles and collisions, and the operating system services
// the game calls. No Atari ROM is used: where the game asks for the OS font ($E000) the cartridge's
// own capitals are substituted. It is a model written for this port, not a verified emulator.
import { Cpu6502 } from './m0/lib/mos6502.mjs';

export const WIDTH = 160, HEIGHT = 240, TOP = 8;
export const LINES = 262, CYCLES_PER_LINE = 114, VBLANK_LINE = 248;
const SENTINEL = 0x0111;

export function createMachine(cart, hooks = {}) {
  const ram = new Uint8Array(65536);
  const reg = new Uint8Array(65536);
  let coll = new Uint8Array(16);
  let wsync = false, nmist = 0, consol = 7, seed = hooks.seed ?? 1, frameNo = 0;
  const watched = (a) => a === 0x0278 || a === 0x0279 || a === 0x0284 || a === 0x0285 || a === 0xd01f || a === 0xd20a || (a >= 0xd004 && a <= 0xd00f);

  function raw(a) {
    if (a >= 0xa000 && a < 0xc000) return cart[a - 0xa000];
    if (a >= 0xe000 && a < 0xe400) return cart[0x1c00 + (a & 0x1ff)];
    if (a >= 0xd000 && a < 0xd020) {
      const r = a & 0x1f;
      if (r < 16) return coll[r];
      return r === 0x1f ? consol : 1;
    }
    if (a === 0xd20a) { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 16) & 255; }
    if (a === 0xd40f) return nmist;
    if (a === 0xd40e) return 0xff;             // NMIEN is write only; the game relies on reading $FF
    return ram[a];
  }
  const bus = {
    read(a) {
      const v = raw(a);
      if (hooks.onRead && watched(a)) hooks.onRead(a, v);
      return v;
    },
    write(a, v) {
      if (a >= 0xa000 && a < 0xc000) return;
      if (a >= 0xd000 && a < 0xd800) {
        reg[a] = v;
        if (hooks.onWrite && a >= 0xd200 && a <= 0xd208) hooks.onWrite(a, v);
        if (a === 0xd40a) wsync = true;
        if (a === 0xd40f) nmist = 0;
        if (a === 0xd01e) coll.fill(0);
        return;
      }
      ram[a] = v;
    },
  };
  const cpu = new Cpu6502(bus);

  function rts() { const lo = cpu.pull(), hi = cpu.pull(); cpu.pc = ((hi << 8 | lo) + 1) & 0xffff; }
  function step() {
    if (cpu.pc === 0xe45c) { ram[0x0224] = cpu.y; ram[0x0225] = cpu.x; rts(); return 6; }
    if (cpu.pc === 0xe465) { rts(); return 6; }
    if (hooks.onPc) hooks.onPc(cpu.pc);
    const before = cpu.cycles; cpu.step(); return cpu.cycles - before;
  }
  // Run a routine of the game to its end, then give the processor back untouched.
  function callRoutine(addr, interrupt = false) {
    const saved = [cpu.pc, cpu.sp, cpu.a, cpu.x, cpu.y, cpu.p];
    if (interrupt) { cpu.push(SENTINEL >> 8); cpu.push(SENTINEL & 255); cpu.push(cpu.p); }
    else { cpu.push((SENTINEL - 1) >> 8); cpu.push((SENTINEL - 1) & 255); }
    cpu.pc = addr;
    let used = 0;
    for (let i = 0; i < 100000 && cpu.pc !== SENTINEL && cpu.pc !== 0xe462; i++) used += step();
    [cpu.pc, cpu.sp, cpu.a, cpu.x, cpu.y] = saved; cpu.setP(saved[5]);
    return used;
  }

  function loadShadows() {
    reg[0xd400] = ram[0x022f]; reg[0xd402] = ram[0x0230]; reg[0xd403] = ram[0x0231]; reg[0xd409] = ram[0x02f4];
    reg[0xd01b] = ram[0x026f];
    for (let i = 0; i < 9; i++) reg[0xd012 + i] = ram[0x02c0 + i];
  }
  function vblank() {
    frameNo++;
    nmist |= 0x40;
    if (!(reg[0xd40e] & 0x40)) return 0;
    let used = 0;
    loadShadows();
    for (const t of [0x0218, 0x021a, 0x021c]) {
      let v = ram[t] | ram[t + 1] << 8;
      if (!v) continue;
      v--; ram[t] = v & 255; ram[t + 1] = v >> 8;
      if (v) continue;
      if (t === 0x021c) ram[0x022a] = 0;
      else { const vec = t === 0x0218 ? 0x0226 : 0x0228; used += callRoutine(ram[vec] | ram[vec + 1] << 8); }
    }
    const deferred = ram[0x0224] | ram[0x0225] << 8;
    if (deferred) { if (hooks.onVbi) hooks.onVbi(true); used += callRoutine(deferred); if (hooks.onVbi) hooks.onVbi(false); }
    return used + 150;                          // the operating system's own share, roughly
  }

  // ---- the display ----------------------------------------------------------------------
  // One walker over the display list, used both while the program runs and for a still picture.
  function walker() {
    let dl = reg[0xd402] | reg[0xd403] << 8, screen = 0, mode = null, row = 0, ended = false;
    const next = () => { const v = raw(dl); dl = (dl + 1) & 0xffff; return v; };
    return {
      // the mode line that covers the next scanline, and the DMA cycles that line costs
      line() {
        let dma = 0;
        if (!ended && (reg[0xd400] & 0x20) && (!mode || row >= mode.h)) {
          const op = next(), m = op & 15;
          dma += 1; row = 0;
          if (m === 0) mode = { m: 0, h: ((op >> 4) & 7) + 1, dli: op & 128 };
          else if (m === 1) { dl = raw(dl) | raw((dl + 1) & 0xffff) << 8; dma += 2; if (op & 64) ended = true; mode = { m: 0, h: 1, dli: op & 128 }; }
          else {
            if (op & 64) { screen = next(); screen |= next() << 8; dma += 2; }
            const info = { 4: [8, 40], 6: [8, 20], 7: [16, 20] }[m];
            if (!info) throw new Error(`ANTIC mode ${m}`);
            mode = { m, h: info[0], n: info[1], at: screen, dli: op & 128 };
            screen += info[1];
          }
        }
        if (mode && mode.m) dma += mode.n * (row === 0 ? 2 : 1);
        return { mode: ended && mode && !mode.m ? null : mode, row, dma };
      },
      done() { if (mode && !ended) row++; else if (ended) mode = null; },
    };
  }

  const pf = new Uint8Array(4), field = new Int8Array(WIDTH), who = new Uint8Array(WIDTH), mis = new Uint8Array(WIDTH);
  function renderLine(frame, y, mode, row, hits) {
    const color = frame.subarray(y * WIDTH, (y + 1) * WIDTH);
    pf[0] = reg[0xd016]; pf[1] = reg[0xd017]; pf[2] = reg[0xd018]; pf[3] = reg[0xd019];
    field.fill(-1);
    color.fill(reg[0xd01a]);
    if (mode && mode.m) {
      const chbase = reg[0xd409] << 8;
      const sub = mode.m === 7 ? row >> 1 : row;
      for (let c = 0; c < mode.n; c++) {
        const ch = raw(mode.at + c);
        if (mode.m === 4) {
          const bits = raw((chbase & 0xfc00) + (ch & 127) * 8 + sub);
          for (let i = 0; i < 4; i++) {
            let v = (bits >> (6 - 2 * i)) & 3;
            if (!v) continue;
            v = v === 3 && ch & 128 ? 3 : v - 1;
            color[c * 4 + i] = pf[v]; field[c * 4 + i] = v;
          }
        } else {
          const bits = raw((chbase & 0xfe00) + (ch & 63) * 8 + sub), v = ch >> 6;
          for (let i = 0; i < 8; i++) if (bits & (128 >> i)) { color[c * 8 + i] = pf[v]; field[c * 8 + i] = v; }
        }
      }
    }
    const base = (reg[0xd407] & 0xf8) << 8;
    if (!reg[0xd01d] || !(reg[0xd400] & 0x0c)) return;
    const scan = y + TOP;
    who.fill(0); mis.fill(0);
    for (let p = 0; p < 4; p++) {
      const bits = ram[base + 0x400 + p * 0x100 + scan];
      for (let i = 0; i < 8; i++) { const x = reg[0xd000 + p] - 48 + i; if (bits & (128 >> i) && x >= 0 && x < WIDTH) who[x] |= 1 << p; }
      const mb = (ram[base + 0x300 + scan] >> (p * 2)) & 3;
      for (let i = 0; i < 2; i++) { const x = reg[0xd004 + p] - 48 + i; if (mb & (2 >> i) && x >= 0 && x < WIDTH) mis[x] |= 1 << p; }
    }
    const fifth = reg[0xd01b] & 0x10;
    for (let x = 0; x < WIDTH; x++) {
      if (!who[x] && !mis[x]) continue;
      for (let p = 0; p < 4; p++) {
        // registers: $D000 missile-playfield, $D004 player-playfield, $D008 missile-player, $D00C player-player
        if (who[x] & (1 << p)) { if (field[x] >= 0) hits[4 + p] |= 1 << field[x]; hits[12 + p] |= who[x] & ~(1 << p); }
        if (mis[x] & (1 << p)) { if (field[x] >= 0) hits[p] |= 1 << field[x]; hits[8 + p] |= who[x]; }
      }
      if (mis[x]) color[x] = fifth ? pf[3] : reg[0xd012 + 31 - Math.clz32(mis[x] & -mis[x])];
      if (who[x]) color[x] = reg[0xd012 + 31 - Math.clz32(who[x] & -who[x])];
    }
  }

  const frame = new Uint8Array(WIDTH * HEIGHT);
  const stats = { cpu: 0 };
  function runFrame() {
    let walk = walker(), debt = 0;
    for (let line = 0; line < LINES; line++) {
      const y = line - TOP;
      let dma = 9;                                                 // memory refresh
      if (line === VBLANK_LINE) debt += vblank();
      const visible = y >= 0 && y < HEIGHT;
      let now = null;
      if (line === TOP) walk = walker();                            // ANTIC starts the list here
      if (visible) {
        now = walk.line();
        dma += now.dma + ((reg[0xd400] & 0x0c) ? 5 : 0);
        if (now.mode && now.row === now.mode.h - 1 && now.mode.dli && reg[0xd40e] & 0x80) {
          cpu.push(cpu.pc >> 8); cpu.push(cpu.pc & 255); cpu.push(cpu.p); cpu.pc = ram[0x0200] | ram[0x0201] << 8;
        }
      }
      let budget = CYCLES_PER_LINE - dma - debt;
      wsync = false;
      while (budget > 0 && !wsync) { const n = step(); budget -= n; stats.cpu += n; }
      debt = wsync ? 0 : -budget;
      if (visible) { renderLine(frame, y, now.mode, now.row, coll); walk.done(); }
    }
  }

  // A still picture of the memory as it is now, with the game's own display list interrupts.
  // Nothing in the machine changes. Returns the picture and the collisions it would raise.
  function stillPicture() {
    const keepRam = [ram[0xbf], ram[0x0200], ram[0x0201]], keepReg = reg.slice(0xd000, 0xd420), keepWsync = wsync;
    const onRead = hooks.onRead, onPc = hooks.onPc;
    hooks.onRead = null; hooks.onPc = null;
    loadShadows();
    const out = new Uint8Array(WIDTH * HEIGHT), hits = new Uint8Array(16), walk = walker();
    for (let y = 0; y < HEIGHT; y++) {
      const now = walk.line();
      renderLine(out, y, now.mode, now.row, hits);
      if (now.mode && now.row === now.mode.h - 1 && now.mode.dli && reg[0xd40e] & 0x80) callRoutine(ram[0x0200] | ram[0x0201] << 8, true);
      walk.done();
    }
    [ram[0xbf], ram[0x0200], ram[0x0201]] = keepRam; reg.set(keepReg, 0xd000); wsync = keepWsync;
    hooks.onRead = onRead; hooks.onPc = onPc;
    return { picture: out, hits };
  }

  // power on: what the operating system leaves behind before it starts the cartridge
  ram[0x022f] = 0x22; ram[0x02f4] = 0xe0; ram[0x0278] = ram[0x0279] = 15; ram[0x0284] = ram[0x0285] = 1;
  reg[0xd40e] = 0x40; reg[0xd409] = 0xe0;
  cpu.pc = cart[0x1ffa] | cart[0x1ffb] << 8; cpu.sp = 0xff;

  return {
    ram, reg, cpu, frame, stats, stillPicture, runFrame, step, callRoutine,
    get frames() { return frameNo; },
    setInput(input = {}) {
      ram[0x0278] = input.stick ?? 15; ram[0x0279] = input.stick2 ?? input.stick ?? 15;
      ram[0x0284] = input.fire ? 0 : 1; ram[0x0285] = input.fire2 ?? input.fire ? 0 : 1;
      consol = 7 & ~(input.console ?? 0);
    },
    run(n, input) { for (let i = 0; i < n; i++) { this.setInput(input); runFrame(); } },
  };
}
