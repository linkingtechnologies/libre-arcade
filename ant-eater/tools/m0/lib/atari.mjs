// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Just enough of an Atari 8-bit computer to run the 8K cartridge rebuilt from the disk files:
// 6502, ANTIC modes 4/6/7 with display list interrupts, GTIA players, missiles and collisions,
// and the few operating system services the game calls. No Atari ROM is used. Where the game asks
// for the OS font ($E000) the cartridge's own letters are substituted. Timing is approximate.
import { Cpu6502 } from './mos6502.mjs';
import { png } from './png.mjs';

export function createMachine(cart) {
const ram = new Uint8Array(65536);
const reg = new Uint8Array(65536);          // last value written to a hardware register
const coll = { mpf: [0, 0, 0, 0], ppf: [0, 0, 0, 0], mpl: [0, 0, 0, 0], ppl: [0, 0, 0, 0] };
let wsync = false, nmist = 0, consol = 7, seed = 1;
const bus = {
  read(a) {
    if (a >= 0xa000 && a < 0xc000) return cart[a - 0xa000];
    if (a >= 0xe000 && a < 0xe400) return cart[0x1c00 + (a & 0x1ff)];
    if (a >= 0xd000 && a < 0xd020) {
      const r = a & 0x1f;
      if (r < 4) return coll.mpf[r];
      if (r < 8) return coll.ppf[r - 4];
      if (r < 12) return coll.mpl[r - 8];
      if (r < 16) return coll.ppl[r - 12];
      return r === 0x1f ? consol : 1;
    }
    if (a === 0xd20a) { seed = (seed * 1103515245 + 12345) >>> 0; return (seed >>> 16) & 255; }
    if (a === 0xd40f) return nmist;
    if (a === 0xd40e) return 0xff;
    return ram[a];
  },
  write(a, v) {
    if (a >= 0xa000 && a < 0xc000) return;
    if (a >= 0xd000 && a < 0xd800) {
      reg[a] = v;
      if (a === 0xd40a) wsync = true;
      if (a === 0xd40f) nmist = 0;
      if (a === 0xd01e) for (const k of Object.values(coll)) k.fill(0);
      return;
    }
    ram[a] = v;
  },
};
const cpu = new Cpu6502(bus);

function reset() {
  ram.fill(0); reg.fill(0);
  ram[0x022f] = 0x22; ram[0x02f4] = 0xe0; ram[0x0278] = ram[0x0279] = 15; ram[0x0284] = ram[0x0285] = 1;
  reg[0xd40e] = 0x40; reg[0xd409] = 0xe0;
  cpu.pc = 0xb700; cpu.sp = 0xff;
}

function rts() { const lo = cpu.pull(), hi = cpu.pull(); cpu.pc = ((hi << 8 | lo) + 1) & 0xffff; }
function stepTrapped() {
  if (cpu.pc === 0xe45c) { ram[0x0224] = cpu.y; ram[0x0225] = cpu.x; rts(); return 6; }
  if (cpu.pc === 0xe465) { rts(); return 6; }
  const before = cpu.cycles; cpu.step(); return cpu.cycles - before;
}
// run an interrupt routine of the game to its end, then give the processor back untouched
function callRoutine(addr) {
  const saved = [cpu.pc, cpu.sp, cpu.a, cpu.x, cpu.y, cpu.p];
  const SENTINEL = 0x0111;
  cpu.push((SENTINEL - 1) >> 8); cpu.push((SENTINEL - 1) & 255);
  cpu.pc = addr;
  for (let i = 0; i < 100000 && cpu.pc !== SENTINEL && cpu.pc !== 0xe462; i++) stepTrapped();
  [cpu.pc, cpu.sp, cpu.a, cpu.x, cpu.y] = saved; cpu.setP(saved[5]);
}

function vblank() {
  nmist |= 0x40;
  if (!(reg[0xd40e] & 0x40)) return;
  reg[0xd400] = ram[0x022f]; reg[0xd402] = ram[0x0230]; reg[0xd403] = ram[0x0231]; reg[0xd409] = ram[0x02f4];
  reg[0xd01b] = ram[0x026f];
  for (let i = 0; i < 9; i++) reg[0xd012 + i] = ram[0x02c0 + i];
  for (const t of [0x0218, 0x021a, 0x021c]) {
    let v = ram[t] | ram[t + 1] << 8;
    if (!v) continue;
    v--; ram[t] = v & 255; ram[t + 1] = v >> 8;
    if (v) continue;
    if (t === 0x021c) ram[0x022a] = 0;
    else { const vec = t === 0x0218 ? 0x0226 : 0x0228; callRoutine(ram[vec] | ram[vec + 1] << 8); }
  }
  const deferred = ram[0x0224] | ram[0x0225] << 8;
  if (deferred) callRoutine(deferred);
}

// ---- display ------------------------------------------------------------------------------
const WIDTH = 160, HEIGHT = 240, TOP = 8;
const frame = new Uint8Array(WIDTH * HEIGHT);       // Atari colour bytes
let dl = 0, mode = null, row = 0, screen = 0, jvb = false;
function dlByte() { const v = bus.read(dl); dl = (dl + 1) & 0xffff; return v; }
function nextModeLine() {
  const op = dlByte(), m = op & 15;
  if (m === 0) return { m: 0, h: ((op >> 4) & 7) + 1, dli: op & 128 };
  if (m === 1) { dl = bus.read(dl) | bus.read((dl + 1) & 0xffff) << 8; if (op & 64) jvb = true; return { m: 0, h: 1, dli: op & 128 }; }
  if (op & 64) { screen = dlByte(); screen |= dlByte() << 8; }
  const info = { 4: [8, 40], 6: [8, 20], 7: [16, 20] }[m];
  if (!info) throw new Error('ANTIC mode ' + m);
  const line = { m, h: info[0], n: info[1], at: screen, dli: op & 128 };
  screen += info[1];
  return line;
}

function renderLine(y) {
  const bg = reg[0xd01a], pf = [reg[0xd016], reg[0xd017], reg[0xd018], reg[0xd019]];
  const color = new Uint8Array(WIDTH).fill(bg), field = new Int8Array(WIDTH).fill(-1);
  if (mode && mode.m) {
    const chbase = reg[0xd409] << 8;
    const sub = mode.m === 7 ? row >> 1 : row;
    for (let c = 0; c < mode.n; c++) {
      const ch = bus.read(mode.at + c);
      if (mode.m === 4) {
        const bits = bus.read((chbase & 0xfc00) + (ch & 127) * 8 + sub);
        for (let i = 0; i < 4; i++) {
          let v = (bits >> (6 - 2 * i)) & 3;
          if (!v) continue;
          v = v === 3 && ch & 128 ? 3 : v - 1;
          color[c * 4 + i] = pf[v]; field[c * 4 + i] = v;
        }
      } else {
        const bits = bus.read((chbase & 0xfe00) + (ch & 63) * 8 + sub), v = ch >> 6;
        for (let i = 0; i < 8; i++) if (bits & (128 >> i)) { color[c * 8 + i] = pf[v]; field[c * 8 + i] = v; }
      }
    }
  }
  // players and missiles, single line resolution
  const dma = reg[0xd400], base = (reg[0xd407] & 0xf8) << 8;
  if (reg[0xd01d] && (dma & 0x0c)) {
    const scan = y + TOP;
    const who = new Uint8Array(WIDTH), mis = new Uint8Array(WIDTH);
    for (let p = 0; p < 4; p++) {
      const bits = ram[base + 0x400 + p * 0x100 + scan];
      for (let i = 0; i < 8; i++) { const x = reg[0xd000 + p] - 48 + i; if (bits & (128 >> i) && x >= 0 && x < WIDTH) who[x] |= 1 << p; }
      const mb = (ram[base + 0x300 + scan] >> (p * 2)) & 3;
      for (let i = 0; i < 2; i++) { const x = reg[0xd004 + p] - 48 + i; if (mb & (2 >> i) && x >= 0 && x < WIDTH) mis[x] |= 1 << p; }
    }
    const fifth = reg[0xd01b] & 0x10;
    for (let x = 0; x < WIDTH; x++) {
      for (let p = 0; p < 4; p++) {
        if (who[x] & (1 << p)) { if (field[x] >= 0) coll.ppf[p] |= 1 << field[x]; coll.ppl[p] |= who[x] & ~(1 << p); }
        if (mis[x] & (1 << p)) { if (field[x] >= 0) coll.mpf[p] |= 1 << field[x]; coll.mpl[p] |= who[x]; }
      }
      if (mis[x]) color[x] = fifth ? pf[3] : reg[0xd012 + 31 - Math.clz32(mis[x] & -mis[x])];
      if (who[x]) color[x] = reg[0xd012 + 31 - Math.clz32(who[x] & -who[x])];
    }
  }
  frame.set(color, y * WIDTH);
}

function runFrame() {
  let pendingDli = false;
  mode = null; row = 0; jvb = false; dl = reg[0xd402] | reg[0xd403] << 8;
  let debt = 0;
  for (let line = 0; line < 262; line++) {
    const y = line - TOP;
    if (line === 248) vblank();
    const visible = y >= 0 && y < HEIGHT;
    if (visible) {
      if (!jvb && (reg[0xd400] & 0x20) && (!mode || row >= mode.h)) { mode = nextModeLine(); row = 0; }
      if (mode && row === mode.h - 1 && mode.dli && reg[0xd40e] & 0x80 && !jvb) pendingDli = true;
    }
    if (pendingDli) { pendingDli = false; cpu.push(cpu.pc >> 8); cpu.push(cpu.pc & 255); cpu.push(cpu.p); cpu.pc = ram[0x0200] | ram[0x0201] << 8; }
    let budget = (visible ? 85 : 105) - debt;
    wsync = false;
    while (budget > 0 && !wsync) budget -= stepTrapped();
    debt = wsync ? 0 : -budget;
    if (visible) { renderLine(y); if (mode && !jvb) row++; else if (jvb) mode = null; }
  }
}

// ---- pictures -----------------------------------------------------------------------------
function rgb(c) {                                   // approximate NTSC palette
  const hue = c >> 4, lum = (c & 14) / 14;
  const y = lum * 0.92;
  if (!hue) return [y, y, y].map((v) => Math.round(v * 255));
  const ang = ((hue - 1) * 25.7 - 58) * Math.PI / 180;
  const i = 0.18 * Math.cos(ang), q = 0.18 * Math.sin(ang);
  return [y + 0.956 * i + 0.621 * q, y - 0.272 * i - 0.647 * q, y - 1.106 * i + 1.703 * q].map((v) => Math.max(0, Math.min(255, Math.round(v * 255))));
}
function shot(file) {
  const W = WIDTH * 4, H = HEIGHT * 2, img = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) img.set(rgb(frame[(y >> 1) * WIDTH + (x >> 2)]), (y * W + x) * 3);
  png(file, W, H, img);
}
reset();
return {
  ram, cpu, shot,
  run(n, input = {}) {
    for (let i = 0; i < n; i++) {
      ram[0x0278] = input.stick ?? 15; ram[0x0284] = input.fire ? 0 : 1; consol = 7 & ~(input.console ?? 0);
      runFrame();
    }
  },
};
}
