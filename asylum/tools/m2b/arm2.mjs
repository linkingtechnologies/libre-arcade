// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M2b oracle tool: an ARM2 interpreter (26-bit address space, the instruction set of the Acorn Archimedes' ARM2:
// data processing, MUL/MLA, LDR/STR, LDM/STM, B/BL, SWI; no coprocessor, no SWP). It runs Asylum's shipped GameCode;
// it is a verification tool, never shipped with the game.
//
// The behaviour follows the ARM2 rules as published by Acorn/VLSI (ARM2 datasheet, "Acorn RISC Machine family data
// manual", 1990) and the RISC OS PRM. The points where ARM2 differs from later ARMs are implemented as ARM2 does them,
// each marked "ARM2:" below:
//   - R15 holds PC (bits 2-25) and PSR (N Z C V I F in bits 31-26, mode in bits 1-0);
//   - R15 read as Rn gives PC+8 without PSR, as Rm (or stored by STR/STM) gives PC+8/+12 with PSR;
//   - a register-specified shift makes R15 read as PC+12;
//   - an unaligned LDR returns the word rotated by 8 * (address & 3); an unaligned STR writes the aligned word;
//   - LDR/LDM into R15 without ^, or a data operation into R15 without S, change only the PC bits;
//   - in user mode, ^/S writes into R15 change only N Z C V (I, F and mode need a privileged mode).
// SWIs are handed to `onSwi(cpu, number)`, which re-creates them; addresses in `traps` run a JS function instead of
// ARM code (for the routine whose address a module hands out).

export const N = 0x80000000, Z = 0x40000000, C = 0x20000000, V = 0x10000000;
const PCMASK = 0x03fffffc;
const ROR = (v, n) => (n & 31) ? ((v >>> (n & 31)) | (v << (32 - (n & 31)))) >>> 0 : v >>> 0;

export class Arm2 {
  constructor({ memBytes = 1 << 26 } = {}) {
    this.buf = new ArrayBuffer(memBytes);
    this.m8 = new Uint8Array(this.buf);
    this.m32 = new Uint32Array(this.buf);
    this.memMask = memBytes - 1;
    this.r = new Array(16).fill(0); // r[15] is not used: the PC is this.pc
    this.pc = 0; // address of the next instruction to fetch
    this.flags = 0; // N Z C V in bits 31-28
    this.mode = 0; // 0 user (the game runs in user mode, called from BASIC)
    this.onSwi = () => { throw new Error('SWI without handler'); };
    this.traps = new Map();
    this.hooks = new Map(); // address -> function run before the instruction there (the instruction still runs)
    this.steps = 0;
    this.cur = 0; // address of the instruction being executed
  }

  // ---------- memory ----------
  check(a) {
    if (a > this.memMask) throw new Error(`address ${a.toString(16)} outside memory (at ${this.cur.toString(16)})`);
    return a;
  }
  read32(a) { a = this.check(a & 0x03ffffff); const w = this.m32[a >>> 2]; return (a & 3) ? ROR(w, 8 * (a & 3)) : w; } // ARM2: rotated
  write32(a, v) { a = this.check(a & 0x03fffffc); this.m32[a >>> 2] = v >>> 0; } // ARM2: aligned word
  read8(a) { return this.m8[this.check(a & 0x03ffffff)]; }
  write8(a, v) { this.m8[this.check(a & 0x03ffffff)] = v & 0xff; }
  readString(a, term = 0) { let s = ''; for (;;) { const c = this.read8(a++); if (c === term || (term === 0 && c < 32 && c !== 9) || s.length > 4096) return s; s += String.fromCharCode(c); } }
  writeString(a, s) { for (let i = 0; i < s.length; i++) this.write8(a + i, s.charCodeAt(i)); this.write8(a + s.length, 0); }
  load(a, bytes) { this.m8.set(bytes, a); }

  // ---------- R15 ----------
  get psr() { return (this.flags | this.mode) >>> 0; }
  get r15() { return (this.pc | this.flags | this.mode) >>> 0; } // as the next instruction would see the PC (no +8)

  cond(c) {
    const f = this.flags;
    switch (c) {
      case 0: return (f & Z) !== 0; // EQ
      case 1: return (f & Z) === 0; // NE
      case 2: return (f & C) !== 0; // CS
      case 3: return (f & C) === 0; // CC
      case 4: return (f & N) !== 0; // MI
      case 5: return (f & N) === 0; // PL
      case 6: return (f & V) !== 0; // VS
      case 7: return (f & V) === 0; // VC
      case 8: return (f & C) !== 0 && (f & Z) === 0; // HI
      case 9: return (f & C) === 0 || (f & Z) !== 0; // LS
      case 10: return !(f & N) === !(f & V); // GE
      case 11: return !(f & N) !== !(f & V); // LT
      case 12: return (f & Z) === 0 && !(f & N) === !(f & V); // GT
      case 13: return (f & Z) !== 0 || !(f & N) !== !(f & V); // LE
      case 14: return true; // AL
      default: return false; // NV: ARM2 never executes it
    }
  }

  // writes R15 from a full 32-bit value: PC bits always, flags only when `s`
  setR15(v, s) {
    this.pc = v & PCMASK;
    if (s) this.flags = (v & 0xf0000000) >>> 0; // ARM2 user mode: only N Z C V
  }

  // register value as an operand: R15 reads PC+8 (+12 with a register-specified shift); withPsr for Rm
  reg(n, extra, withPsr) {
    if (n !== 15) return this.r[n] >>> 0;
    const p = (this.cur + 8 + extra) & PCMASK;
    return withPsr ? (p | this.flags | this.mode) >>> 0 : p;
  }

  // ---------- shifter ----------
  // returns value; this.sc holds the shifter carry (bit 0/1)
  shiftImm(v, type, amt) {
    const c = (this.flags & C) ? 1 : 0;
    switch (type) {
      case 0: if (amt === 0) { this.sc = c; return v; } this.sc = (v >>> (32 - amt)) & 1; return (v << amt) >>> 0;
      case 1: if (amt === 0) { this.sc = v >>> 31; return 0; } this.sc = (v >>> (amt - 1)) & 1; return v >>> amt; // LSR #32
      case 2: if (amt === 0) { this.sc = v >>> 31; return (v >> 31) >>> 0; } this.sc = (v >>> (amt - 1)) & 1; return (v >> amt) >>> 0;
      default: if (amt === 0) { this.sc = v & 1; return ((c << 31) | (v >>> 1)) >>> 0; } // RRX
        this.sc = (v >>> (amt - 1)) & 1; return ROR(v, amt);
    }
  }
  shiftReg(v, type, amt) {
    const c = (this.flags & C) ? 1 : 0;
    if (amt === 0) { this.sc = c; return v; }
    switch (type) {
      case 0: if (amt < 32) { this.sc = (v >>> (32 - amt)) & 1; return (v << amt) >>> 0; } this.sc = amt === 32 ? v & 1 : 0; return 0;
      case 1: if (amt < 32) { this.sc = (v >>> (amt - 1)) & 1; return v >>> amt; } this.sc = amt === 32 ? v >>> 31 : 0; return 0;
      case 2: if (amt < 32) { this.sc = (v >>> (amt - 1)) & 1; return (v >> amt) >>> 0; } this.sc = v >>> 31; return (v >> 31) >>> 0;
      default: { const a = amt & 31; if (a === 0) { this.sc = v >>> 31; return v; } this.sc = (v >>> (a - 1)) & 1; return ROR(v, a); }
    }
  }

  // ---------- execution ----------
  step() {
    const pc = this.pc;
    this.cur = pc;
    if (this.hooks.size) { const h = this.hooks.get(pc); if (h) h(this); }
    const t = this.traps.get(pc);
    if (t) { t(this); this.steps++; return; }
    const ins = this.m32[this.check(pc) >>> 2];
    this.pc = (pc + 4) & PCMASK;
    this.steps++;
    if (!this.cond(ins >>> 28)) return;
    switch ((ins >>> 25) & 7) {
      case 0:
        if ((ins & 0x0fc000f0) === 0x00000090) return this.mul(ins);
        if ((ins & 0x90) === 0x90) return this.undef(ins);
        return this.dataProc(ins);
      case 1: return this.dataProc(ins);
      case 2: return this.ldrStr(ins);
      case 3: if (ins & 0x10) return this.undef(ins); return this.ldrStr(ins);
      case 4: return this.ldmStm(ins);
      case 5: {
        const off = ((ins << 8) >> 6); // sign-extended 24 bits, times 4
        if (ins & 0x01000000) this.r[14] = ((pc + 4) | this.flags | this.mode) >>> 0; // ARM2: R14 = PC+PSR
        this.pc = (pc + 8 + off) & PCMASK;
        return;
      }
      case 6: return this.undef(ins);
      default:
        if (ins & 0x01000000) return this.onSwi(this, ins & 0x00ffffff);
        return this.undef(ins);
    }
  }

  undef(ins) { throw new Error(`undefined instruction ${(ins >>> 0).toString(16)} at ${this.cur.toString(16)}`); }

  dataProc(ins) {
    const op = (ins >>> 21) & 15, s = (ins >>> 20) & 1, rn = (ins >>> 16) & 15, rd = (ins >>> 12) & 15;
    let b;
    let regShift = 0;
    if (ins & 0x02000000) {
      const rot = ((ins >>> 8) & 15) * 2;
      b = ROR(ins & 0xff, rot);
      this.sc = rot === 0 ? ((this.flags & C) ? 1 : 0) : b >>> 31;
    } else {
      const type = (ins >>> 5) & 3;
      if (ins & 0x10) {
        regShift = 4;
        const amt = this.reg((ins >>> 8) & 15, 4, false) & 0xff;
        b = this.shiftReg(this.reg(ins & 15, 4, true), type, amt);
      } else {
        b = this.shiftImm(this.reg(ins & 15, 0, true), type, (ins >>> 7) & 31);
      }
    }
    const a = this.reg(rn, regShift, false); // ARM2: Rn = R15 has no PSR
    let res, cOut = this.sc, vOut = (this.flags & V) ? 1 : 0, logical = false;
    switch (op) {
      case 0: case 8: res = (a & b) >>> 0; logical = true; break; // AND TST
      case 1: case 9: res = (a ^ b) >>> 0; logical = true; break; // EOR TEQ
      case 2: case 10: res = (a - b) >>> 0; cOut = a >= b ? 1 : 0; vOut = (((a ^ b) & (a ^ res)) >>> 31); break; // SUB CMP
      case 3: res = (b - a) >>> 0; cOut = b >= a ? 1 : 0; vOut = (((b ^ a) & (b ^ res)) >>> 31); break; // RSB
      case 4: case 11: res = (a + b) >>> 0; cOut = (a + b) > 0xffffffff ? 1 : 0; vOut = ((~(a ^ b) & (a ^ res)) >>> 31); break; // ADD CMN
      case 5: { const c = (this.flags & C) ? 1 : 0; res = (a + b + c) >>> 0; cOut = (a + b + c) > 0xffffffff ? 1 : 0; vOut = ((~(a ^ b) & (a ^ res)) >>> 31); break; } // ADC
      case 6: { const c = (this.flags & C) ? 1 : 0; res = (a - b - 1 + c) >>> 0; cOut = a >= b + 1 - c ? 1 : 0; vOut = (((a ^ b) & (a ^ res)) >>> 31); break; } // SBC
      case 7: { const c = (this.flags & C) ? 1 : 0; res = (b - a - 1 + c) >>> 0; cOut = b >= a + 1 - c ? 1 : 0; vOut = (((b ^ a) & (b ^ res)) >>> 31); break; } // RSC
      case 12: res = (a | b) >>> 0; logical = true; break; // ORR
      case 13: res = b >>> 0; logical = true; break; // MOV
      case 14: res = (a & ~b) >>> 0; logical = true; break; // BIC
      default: res = (~b) >>> 0; logical = true; break; // MVN
    }
    const test = op >= 8 && op <= 11;
    if (rd === 15) {
      if (test) { // TSTP/TEQP/CMPP/CMNP: ARM2 writes the PSR from the result
        if (s) this.flags = (res & 0xf0000000) >>> 0;
        return;
      }
      this.setR15(res, s);
      return;
    }
    if (s) {
      let f = (res & N) | (res === 0 ? Z : 0);
      if (logical) f |= (cOut ? C : 0) | (this.flags & V);
      else f |= (cOut ? C : 0) | (vOut ? V : 0);
      this.flags = f >>> 0;
    }
    if (!test) this.r[rd] = res;
  }

  mul(ins) {
    const rd = (ins >>> 16) & 15, rn = (ins >>> 12) & 15, rs = (ins >>> 8) & 15, rm = ins & 15;
    let res = Math.imul(this.r[rm] | 0, this.r[rs] | 0) >>> 0;
    if (ins & 0x00200000) res = (res + this.r[rn]) >>> 0;
    if (rd !== 15) this.r[rd] = res;
    if (ins & 0x00100000) {
      // ARM2: C is left meaningless by the datasheet; it is kept unchanged here (counted in mulsCount)
      this.flags = ((this.flags & (C | V)) | (res & N) | (res === 0 ? Z : 0)) >>> 0;
      this.mulsCount = (this.mulsCount || 0) + 1;
    }
  }

  ldrStr(ins) {
    const p = ins & 0x01000000, u = ins & 0x00800000, byte = ins & 0x00400000, w = ins & 0x00200000, l = ins & 0x00100000;
    const rn = (ins >>> 16) & 15, rd = (ins >>> 12) & 15;
    let off;
    if (ins & 0x02000000) off = this.shiftImm(this.reg(ins & 15, 0, true), (ins >>> 5) & 3, (ins >>> 7) & 31);
    else off = ins & 0xfff;
    const base = this.reg(rn, 0, false);
    const moved = u ? (base + off) >>> 0 : (base - off) >>> 0;
    const addr = p ? moved : base;
    if (l) {
      const v = byte ? this.read8(addr) : this.read32(addr);
      if ((w || !p) && rn !== 15) this.r[rn] = moved;
      if (rd === 15) this.setR15(v, false); // ARM2: PC bits only
      else this.r[rd] = v >>> 0;
    } else {
      const v = rd === 15 ? ((this.cur + 12) & PCMASK | this.flags | this.mode) >>> 0 : this.r[rd] >>> 0;
      if (byte) this.write8(addr, v); else this.write32(addr, v);
      if ((w || !p) && rn !== 15) this.r[rn] = moved;
    }
  }

  ldmStm(ins) {
    const p = ins & 0x01000000, u = ins & 0x00800000, s = ins & 0x00400000, w = ins & 0x00200000, l = ins & 0x00100000;
    const rn = (ins >>> 16) & 15, list = ins & 0xffff;
    let n = 0;
    for (let i = 0; i < 16; i++) if (list & (1 << i)) n++;
    const base = this.reg(rn, 0, false);
    let addr = u ? (p ? base + 4 : base) : (p ? base - 4 * n : base - 4 * n + 4);
    addr >>>= 0;
    const wb = (u ? base + 4 * n : base - 4 * n) >>> 0;
    if (l) {
      if (w && rn !== 15) this.r[rn] = wb; // ARM2: a loaded base overwrites the write-back below
      for (let i = 0; i < 16; i++) {
        if (!(list & (1 << i))) continue;
        const v = this.read32(addr & ~3);
        addr = (addr + 4) >>> 0;
        if (i === 15) this.setR15(v, !!s);
        else this.r[i] = v;
      }
    } else {
      let first = true;
      for (let i = 0; i < 16; i++) {
        if (!(list & (1 << i))) continue;
        let v;
        if (i === 15) v = ((this.cur + 12) & PCMASK | this.flags | this.mode) >>> 0;
        else if (i === rn && w && !first) v = wb; // ARM2: base stored as written back unless it is first
        else v = this.r[i];
        this.write32(addr, v);
        addr = (addr + 4) >>> 0;
        first = false;
      }
      if (w && rn !== 15) this.r[rn] = wb;
    }
  }

  // calls ARM code at `addr` as a subroutine (R14 = a return trap); runs until it returns. Calls may nest (a SWI
  // handled by module code that itself calls a SWI): each depth has its own return address.
  call(addr, maxSteps = 1e9, depth = 0) {
    const RET = 0x03fffff0 - 16 * depth;
    let done = false;
    this.traps.set(RET, () => { done = true; });
    this.r[14] = (RET | this.flags | this.mode) >>> 0;
    this.pc = addr & PCMASK;
    const start = this.steps;
    while (!done) {
      this.step();
      if (this.steps - start > maxSteps) throw new Error('call did not return');
    }
    this.traps.delete(RET);
  }
}

// ---------- disassembler (for debugging and evidence) ----------
const CC = ['EQ', 'NE', 'CS', 'CC', 'MI', 'PL', 'VS', 'VC', 'HI', 'LS', 'GE', 'LT', 'GT', 'LE', '', 'NV'];
const OPS = ['AND', 'EOR', 'SUB', 'RSB', 'ADD', 'ADC', 'SBC', 'RSC', 'TST', 'TEQ', 'CMP', 'CMN', 'ORR', 'MOV', 'BIC', 'MVN'];
const SH = ['LSL', 'LSR', 'ASR', 'ROR'];
const R = (n) => (n === 15 ? 'PC' : n === 14 ? 'R14' : n === 13 ? 'R13' : 'R' + n);
const hx = (v) => '&' + (v >>> 0).toString(16).toUpperCase();

function op2(ins) {
  if (ins & 0x02000000) return '#' + hx(ROR(ins & 0xff, ((ins >>> 8) & 15) * 2));
  const rm = R(ins & 15), t = (ins >>> 5) & 3;
  if (ins & 0x10) return `${rm},${SH[t]} ${R((ins >>> 8) & 15)}`;
  const a = (ins >>> 7) & 31;
  if (a === 0) return t === 0 ? rm : t === 3 ? `${rm},RRX` : `${rm},${SH[t]} #32`;
  return `${rm},${SH[t]} #${a}`;
}

export function disasm(ins, at, swiName = () => null) {
  ins >>>= 0;
  const cc = CC[ins >>> 28];
  switch ((ins >>> 25) & 7) {
    case 0: case 1: {
      if ((ins & 0x0fc000f0) === 0x00000090) {
        const rd = R((ins >>> 16) & 15), rn = R((ins >>> 12) & 15), rs = R((ins >>> 8) & 15), rm = R(ins & 15);
        const s = ins & 0x00100000 ? 'S' : '';
        return ins & 0x00200000 ? `MLA${cc}${s} ${rd},${rm},${rs},${rn}` : `MUL${cc}${s} ${rd},${rm},${rs}`;
      }
      if (!(ins & 0x02000000) && (ins & 0x90) === 0x90) return `UNDEF ${hx(ins)}`;
      const op = (ins >>> 21) & 15, s = (ins >>> 20) & 1, rn = (ins >>> 16) & 15, rd = (ins >>> 12) & 15;
      if (op >= 8 && op <= 11) return `${OPS[op]}${cc}${rd === 15 ? 'P' : ''} ${R(rn)},${op2(ins)}`;
      if (op === 13 || op === 15) return `${OPS[op]}${cc}${s ? 'S' : ''} ${R(rd)},${op2(ins)}`;
      return `${OPS[op]}${cc}${s ? 'S' : ''} ${R(rd)},${R(rn)},${op2(ins)}`;
    }
    case 2: case 3: {
      const l = ins & 0x00100000 ? 'LDR' : 'STR', b = ins & 0x00400000 ? 'B' : '', p = ins & 0x01000000, u = ins & 0x00800000 ? '' : '-', w = ins & 0x00200000 ? '!' : '';
      const rn = (ins >>> 16) & 15, rd = R((ins >>> 12) & 15);
      let off;
      if (ins & 0x02000000) { const a = (ins >>> 7) & 31, t = (ins >>> 5) & 3; off = `${u}${R(ins & 15)}${a || t ? `,${SH[t]} #${a || 32}` : ''}`; }
      else off = (ins & 0xfff) ? `#${u}${hx(ins & 0xfff)}` : '';
      if (rn === 15 && !(ins & 0x02000000) && p) {
        const t = (at + 8 + (u ? 1 : -1) * (ins & 0xfff)) >>> 0;
        return `${l}${cc}${b} ${rd},${hx(t)}`;
      }
      if (p) return `${l}${cc}${b} ${rd},[${R(rn)}${off ? ',' + off : ''}]${w}`;
      return `${l}${cc}${b}${w ? 'T' : ''} ${rd},[${R(rn)}]${off ? ',' + off : ''}`;
    }
    case 4: {
      const l = ins & 0x00100000, p = ins & 0x01000000, u = ins & 0x00800000;
      const mode = (u ? 'I' : 'D') + (p ? 'B' : 'A');
      const regs = [];
      for (let i = 0; i < 16; i++) if (ins & (1 << i)) regs.push(R(i));
      return `${l ? 'LDM' : 'STM'}${cc}${mode} ${R((ins >>> 16) & 15)}${ins & 0x00200000 ? '!' : ''},{${regs.join(',')}}${ins & 0x00400000 ? '^' : ''}`;
    }
    case 5: {
      const t = (at + 8 + ((ins << 8) >> 6)) >>> 0;
      return `B${ins & 0x01000000 ? 'L' : ''}${cc} ${hx(t)}`;
    }
    case 7: if (ins & 0x01000000) { const n = ins & 0xffffff; return `SWI${cc} ${swiName(n) ?? hx(n)}`; }
    // fallthrough
    default: return `CP ${hx(ins)}`;
  }
}
