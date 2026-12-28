// SPDX-License-Identifier: GPL-3.0-or-later
// A 6502 plus just enough of the BBC Micro OS to run Bird Strike's own code headless and silent.
import { OPS } from './asm.mjs';

const TABLE = new Array(256);
for (const [mn, modes] of Object.entries(OPS.MODES)) for (const [mode, op] of Object.entries(modes)) TABLE[op] = [mn, mode];
for (const [mn, op] of Object.entries(OPS.IMPLIED)) TABLE[op] = [mn, 'imp'];
for (const [mn, op] of Object.entries(OPS.BRANCH)) TABLE[op] = [mn, 'rel'];

export class Machine {
  constructor(image) {
    this.m = Uint8Array.from(image);
    Object.assign(this, { a: 0, x: 0, y: 0, s: 0xfd, pc: 0, c: 0, z: 0, i: 0, d: 0, v: 0, n: 0 });
    this.keys = new Set(); // negative INKEY codes held down, as the byte the game passes in X
    this.vduQueue = [];
    this.sounds = 0;
    this.onWrite = null;
  }

  wr(addr, v) {
    addr &= 0xffff;
    if (this.onWrite) this.onWrite(addr, v & 0xff);
    this.m[addr] = v;
  }
  rd(addr) { addr &= 0xffff; if (addr === 0xfe4d) return 0xff; return this.m[addr]; }

  oswrch(ch) {
    const need = { 17: 1, 18: 2, 19: 5, 22: 1, 25: 5, 29: 4, 31: 2 };
    this.vduQueue.push(ch);
    const cmd = this.vduQueue[0];
    if (this.vduQueue.length < 1 + (need[cmd] ?? 0)) return;
    if (cmd === 12 || cmd === 22) this.m.fill(0, 0x3000, 0x8000);
    this.vduQueue = [];
  }

  os(addr) {
    if (addr === 0xffee || addr === 0xffe3) { this.oswrch(this.a); return true; }
    if (addr === 0xfff4) {
      if (this.a === 0x81) {
        if (this.y === 0xff) { const down = this.keys.has(this.x); this.x = down ? 0xff : 0; this.y = this.x; } else { this.c = 1; this.x = 0; this.y = 0xff; }
      } else if (this.a === 0x80) { this.x = 15; this.y = 0; }
      return true;
    }
    if (addr === 0xfff1) { if (this.a === 7) this.sounds++; if (this.a === 0) { const p = this.x | this.y << 8; this.m[this.m[p] | this.m[p + 1] << 8] = 13; this.c = 0; this.y = 0; } return true; }
    if (addr === 0xffce) return true; // OSFIND: Clean closes all files at start
    return false;
  }

  push(v) { this.m[0x100 + this.s] = v; this.s = (this.s - 1) & 0xff; }
  pull() { this.s = (this.s + 1) & 0xff; return this.m[0x100 + this.s]; }
  nz(v) { v &= 0xff; this.z = v === 0 ? 1 : 0; this.n = v >> 7; return v; }

  step() {
    const at = this.pc;
    const entry = TABLE[this.rd(at)];
    if (!entry) throw new Error(`illegal opcode &${this.rd(at).toString(16)} at &${at.toString(16)}`);
    const [mn, mode] = entry;
    const b1 = this.rd(at + 1), b2 = this.rd(at + 2), w = b1 | b2 << 8;
    const zpw = z => this.m[z & 0xff] | this.m[(z + 1) & 0xff] << 8;
    let len = 1, ea = null;
    switch (mode) {
      case 'imm': len = 2; ea = at + 1; break;
      case 'zp': len = 2; ea = b1; break;
      case 'zpx': len = 2; ea = (b1 + this.x) & 0xff; break;
      case 'zpy': len = 2; ea = (b1 + this.y) & 0xff; break;
      case 'abs': len = 3; ea = w; break;
      case 'abx': len = 3; ea = (w + this.x) & 0xffff; break;
      case 'aby': len = 3; ea = (w + this.y) & 0xffff; break;
      case 'inx': len = 2; ea = zpw(b1 + this.x); break;
      case 'iny': len = 2; ea = (zpw(b1) + this.y) & 0xffff; break;
      case 'ind': len = 3; ea = this.rd(w) | this.rd((w & 0xff00) | ((w + 1) & 0xff)) << 8; break;
      case 'rel': len = 2; break;
    }
    this.pc = (at + len) & 0xffff;
    const val = () => this.rd(ea);
    const adc = v => {
      if (this.d) {
        let lo = (this.a & 15) + (v & 15) + this.c, hi = (this.a >> 4) + (v >> 4);
        if (lo > 9) { lo += 6; hi++; }
        this.z = ((this.a + v + this.c) & 0xff) === 0 ? 1 : 0; this.n = (hi >> 3) & 1; this.v = (~(this.a ^ v) & (this.a ^ (hi << 4)) & 0x80) ? 1 : 0;
        if (hi > 9) hi += 6;
        this.c = hi > 15 ? 1 : 0; this.a = ((hi << 4) | (lo & 15)) & 0xff;
      } else {
        const r = this.a + v + this.c;
        this.v = (~(this.a ^ v) & (this.a ^ r) & 0x80) ? 1 : 0; this.c = r > 255 ? 1 : 0; this.a = this.nz(r);
      }
    };
    const sbc = v => {
      if (!this.d) return adc(v ^ 0xff);
      const r = this.a - v - (1 - this.c);
      let lo = (this.a & 15) - (v & 15) - (1 - this.c), hi = (this.a >> 4) - (v >> 4);
      if (lo < 0) { lo -= 6; hi--; }
      if (hi < 0) hi -= 6;
      this.c = r >= 0 ? 1 : 0; this.nz(r); this.v = ((this.a ^ v) & (this.a ^ r) & 0x80) ? 1 : 0;
      this.a = ((hi << 4) | (lo & 15)) & 0xff;
    };
    const cmp = r => { const d = r - val(); this.c = d >= 0 ? 1 : 0; this.nz(d); };
    const rmw = f => { if (mode === 'acc') this.a = f(this.a); else this.wr(ea, f(val())); };
    const branch = cond => { if (cond) this.pc = (this.pc + (b1 < 128 ? b1 : b1 - 256)) & 0xffff; };
    switch (mn) {
      case 'LDA': this.a = this.nz(val()); break; case 'LDX': this.x = this.nz(val()); break; case 'LDY': this.y = this.nz(val()); break;
      case 'STA': this.wr(ea, this.a); break; case 'STX': this.wr(ea, this.x); break; case 'STY': this.wr(ea, this.y); break;
      case 'ADC': adc(val()); break; case 'SBC': sbc(val()); break;
      case 'AND': this.a = this.nz(this.a & val()); break; case 'ORA': this.a = this.nz(this.a | val()); break; case 'EOR': this.a = this.nz(this.a ^ val()); break;
      case 'CMP': cmp(this.a); break; case 'CPX': cmp(this.x); break; case 'CPY': cmp(this.y); break;
      case 'BIT': { const v = val(); this.z = (this.a & v) === 0 ? 1 : 0; this.n = v >> 7; this.v = (v >> 6) & 1; break; }
      case 'INC': rmw(v => this.nz(v + 1)); break; case 'DEC': rmw(v => this.nz(v - 1)); break;
      case 'ASL': rmw(v => { this.c = v >> 7; return this.nz(v << 1); }); break;
      case 'LSR': rmw(v => { this.c = v & 1; return this.nz(v >> 1); }); break;
      case 'ROL': rmw(v => { const c = this.c; this.c = v >> 7; return this.nz(v << 1 | c); }); break;
      case 'ROR': rmw(v => { const c = this.c; this.c = v & 1; return this.nz(v >> 1 | c << 7); }); break;
      case 'INX': this.x = this.nz(this.x + 1); break; case 'INY': this.y = this.nz(this.y + 1); break;
      case 'DEX': this.x = this.nz(this.x - 1); break; case 'DEY': this.y = this.nz(this.y - 1); break;
      case 'TAX': this.x = this.nz(this.a); break; case 'TAY': this.y = this.nz(this.a); break;
      case 'TXA': this.a = this.nz(this.x); break; case 'TYA': this.a = this.nz(this.y); break;
      case 'TSX': this.x = this.nz(this.s); break; case 'TXS': this.s = this.x; break;
      case 'PHA': this.push(this.a); break; case 'PLA': this.a = this.nz(this.pull()); break;
      case 'PHP': this.push(this.n << 7 | this.v << 6 | 0x30 | this.d << 3 | this.i << 2 | this.z << 1 | this.c); break;
      case 'PLP': { const p = this.pull(); this.n = p >> 7; this.v = (p >> 6) & 1; this.d = (p >> 3) & 1; this.i = (p >> 2) & 1; this.z = (p >> 1) & 1; this.c = p & 1; break; }
      case 'CLC': this.c = 0; break; case 'SEC': this.c = 1; break; case 'CLD': this.d = 0; break; case 'SED': this.d = 1; break;
      case 'CLI': this.i = 0; break; case 'SEI': this.i = 1; break; case 'CLV': this.v = 0; break; case 'NOP': break;
      case 'BPL': branch(!this.n); break; case 'BMI': branch(this.n); break; case 'BVC': branch(!this.v); break; case 'BVS': branch(this.v); break;
      case 'BCC': branch(!this.c); break; case 'BCS': branch(this.c); break; case 'BNE': branch(!this.z); break; case 'BEQ': branch(this.z); break;
      case 'JMP': this.pc = ea; if (this.os(ea)) { const lo = this.pull(); this.pc = ((lo | this.pull() << 8) + 1) & 0xffff; } break;
      case 'JSR': if (!this.os(ea)) { const r = (at + 2) & 0xffff; this.push(r >> 8); this.push(r & 0xff); this.pc = ea; } break;
      case 'RTS': { const lo = this.pull(); this.pc = ((lo | this.pull() << 8) + 1) & 0xffff; break; }
      case 'BRK': throw new Error(`BRK at &${at.toString(16)}`);
      default: throw new Error(`unimplemented ${mn}`);
    }
  }
}
