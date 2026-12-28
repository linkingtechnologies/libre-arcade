// SPDX-License-Identifier: GPL-3.0-or-later
// Minimal 6502 assembler: the subset of BeebAsm and of the BBC BASIC inline assembler used by Bird Strike.
import fs from 'node:fs';
import path from 'node:path';

const MODES = {
  // mnemonic: { mode: opcode }
  ADC: { imm: 0x69, zp: 0x65, zpx: 0x75, abs: 0x6d, abx: 0x7d, aby: 0x79, inx: 0x61, iny: 0x71 },
  AND: { imm: 0x29, zp: 0x25, zpx: 0x35, abs: 0x2d, abx: 0x3d, aby: 0x39, inx: 0x21, iny: 0x31 },
  ASL: { acc: 0x0a, zp: 0x06, zpx: 0x16, abs: 0x0e, abx: 0x1e },
  BIT: { zp: 0x24, abs: 0x2c },
  CMP: { imm: 0xc9, zp: 0xc5, zpx: 0xd5, abs: 0xcd, abx: 0xdd, aby: 0xd9, inx: 0xc1, iny: 0xd1 },
  CPX: { imm: 0xe0, zp: 0xe4, abs: 0xec }, CPY: { imm: 0xc0, zp: 0xc4, abs: 0xcc },
  DEC: { zp: 0xc6, zpx: 0xd6, abs: 0xce, abx: 0xde },
  EOR: { imm: 0x49, zp: 0x45, zpx: 0x55, abs: 0x4d, abx: 0x5d, aby: 0x59, inx: 0x41, iny: 0x51 },
  INC: { zp: 0xe6, zpx: 0xf6, abs: 0xee, abx: 0xfe },
  JMP: { abs: 0x4c, ind: 0x6c }, JSR: { abs: 0x20 },
  LDA: { imm: 0xa9, zp: 0xa5, zpx: 0xb5, abs: 0xad, abx: 0xbd, aby: 0xb9, inx: 0xa1, iny: 0xb1 },
  LDX: { imm: 0xa2, zp: 0xa6, zpy: 0xb6, abs: 0xae, aby: 0xbe },
  LDY: { imm: 0xa0, zp: 0xa4, zpx: 0xb4, abs: 0xac, abx: 0xbc },
  LSR: { acc: 0x4a, zp: 0x46, zpx: 0x56, abs: 0x4e, abx: 0x5e },
  ORA: { imm: 0x09, zp: 0x05, zpx: 0x15, abs: 0x0d, abx: 0x1d, aby: 0x19, inx: 0x01, iny: 0x11 },
  ROL: { acc: 0x2a, zp: 0x26, zpx: 0x36, abs: 0x2e, abx: 0x3e },
  ROR: { acc: 0x6a, zp: 0x66, zpx: 0x76, abs: 0x6e, abx: 0x7e },
  SBC: { imm: 0xe9, zp: 0xe5, zpx: 0xf5, abs: 0xed, abx: 0xfd, aby: 0xf9, inx: 0xe1, iny: 0xf1 },
  STA: { zp: 0x85, zpx: 0x95, abs: 0x8d, abx: 0x9d, aby: 0x99, inx: 0x81, iny: 0x91 },
  STX: { zp: 0x86, zpy: 0x96, abs: 0x8e }, STY: { zp: 0x84, zpx: 0x94, abs: 0x8c },
};
const IMPLIED = { BRK: 0x00, CLC: 0x18, CLD: 0xd8, CLI: 0x58, CLV: 0xb8, DEX: 0xca, DEY: 0x88, INX: 0xe8, INY: 0xc8,
  NOP: 0xea, PHA: 0x48, PHP: 0x08, PLA: 0x68, PLP: 0x28, RTI: 0x40, RTS: 0x60, SEC: 0x38, SED: 0xf8, SEI: 0x78,
  TAX: 0xaa, TAY: 0xa8, TSX: 0xba, TXA: 0x8a, TXS: 0x9a, TYA: 0x98 };
const BRANCH = { BCC: 0x90, BCS: 0xb0, BEQ: 0xf0, BMI: 0x30, BNE: 0xd0, BPL: 0x10, BVC: 0x50, BVS: 0x70 };
export const OPS = { MODES, IMPLIED, BRANCH };

/** Split a source line into statements at ':', dropping comments. `;` runs to end of line, `\` up to the next ':'. */
export function statements(line, basic = false) {
  const out = [];
  let cur = '', quote = false, comment = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (comment) { if (basic && c === ':') { comment = false; out.push(cur); cur = ''; } continue; }
    if (quote) { cur += c; if (c === '"') quote = false; continue; }
    if (c === '"') { quote = true; cur += c; continue; }
    if (c === '\\') { comment = true; continue; }
    if (c === ';' && !basic) break;
    if (c === ':') { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  out.push(cur);
  return out.map(s => s.trim()).filter(Boolean);
}

export function evaluate(src, lookup) {
  const tok = [];
  const re = /\s*(&[0-9A-Fa-f]+|\$[0-9A-Fa-f]+|%[01]+|\d+|[A-Za-z_][A-Za-z0-9_]*%?|[()+\-*/!?])/y;
  re.lastIndex = 0;
  let m;
  const text = src.trim();
  while (re.lastIndex < text.length && (m = re.exec(text))) {
    const t = m[1];
    const split = /^(AND|DIV|MOD|EOR|OR)(\d+)$/.exec(t);
    if (split) tok.push(split[1], split[2]); else tok.push(t);
  }
  if (re.lastIndex !== 0 && re.lastIndex < text.length) throw new Error(`cannot lex "${text}"`);
  let p = 0;
  const prec = { OR: 1, EOR: 1, AND: 2, '+': 3, '-': 3, '*': 4, '/': 4, DIV: 4, MOD: 4 };
  const primary = () => {
    const t = tok[p++];
    if (t === undefined) throw new Error(`empty expression "${text}"`);
    if (t === '(') { const v = binary(0); p++; return v; }
    if (t === '-') return -primary();
    if (t === 'LO') return primary() & 0xff;
    if (t === 'HI') return (primary() >> 8) & 0xff;
    if (t === '!') return lookup.peek(primary(), 4);
    if (t === '?') return lookup.peek(primary(), 1);
    if (t[0] === '&' || t[0] === '$') return parseInt(t.slice(1), 16);
    if (t[0] === '%') return parseInt(t.slice(1), 2);
    if (/^\d/.test(t)) return Number(t);
    return lookup(t);
  };
  const binary = min => {
    let v = primary();
    while (tok[p] in prec && prec[tok[p]] > min) {
      const op = tok[p++], r = binary(prec[op]);
      v = op === '+' ? v + r : op === '-' ? v - r : op === '*' ? v * r : op === '/' || op === 'DIV' ? Math.trunc(v / r)
        : op === 'MOD' ? v % r : op === 'AND' ? v & r : op === 'OR' ? v | r : v ^ r;
    }
    return v;
  };
  const v = binary(0);
  if (p < tok.length) throw new Error(`trailing tokens in "${text}"`);
  return v;
}

export class Assembler {
  constructor(memory = new Uint8Array(65536)) {
    this.mem = memory;
    this.owner = new Array(65536).fill(null); // which source wrote each byte
    this.globals = new Map();
    this.scopes = new Map(); // scope id -> Map
    this.saves = [];
    this.listing = []; // { addr, len, src, file }
  }

  lookup(chain) {
    const fn = name => {
      for (let i = chain.length - 1; i >= 0; i--) {
        const s = this.scopes.get(chain[i]);
        if (s && s.has(name)) return s.get(name);
      }
      if (this.globals.has(name)) return this.globals.get(name);
      if (this.pass === 1) { this.unresolved = true; return 0xffff; }
      throw new Error(`undefined symbol ${name}`);
    };
    fn.peek = (a, n) => { let v = 0; for (let i = n - 1; i >= 0; i--) v = v * 256 + this.mem[(a + i) & 0xffff]; return v; };
    return fn;
  }

  emit(bytes, file, src) {
    if (this.pass === 2) {
      this.listing.push({ addr: this.pc, len: bytes.length, src, file });
      bytes.forEach((b, i) => {
        const a = (this.pc + i) & 0xffff;
        this.mem[a] = b & 0xff;
        this.owner[a] = file;
      });
    }
    this.pc += bytes.length;
  }

  define(name, value, scope) { if (scope === null) this.globals.set(name, value); else { if (!this.scopes.has(scope)) this.scopes.set(scope, new Map()); this.scopes.get(scope).set(name, value); } }

  statement(s, file, chain) {
    const look = this.lookup(chain);
    const val = e => evaluate(e, look);
    let m;
    if (s[0] === '.') { // label, possibly followed by more on the same statement
      m = /^\.(\*?)\s*([A-Za-z_][A-Za-z0-9_]*%?)\s*/.exec(s);
      this.define(m[2], this.pc, m[1] ? null : (chain.length ? chain[chain.length - 1] : null));
      const rest = s.slice(m[0].length);
      if (rest) this.statement(rest, file, chain);
      return;
    }
    if (s === '{') { chain.push(++this.scopeCounter); return; }
    if (s === '}') { chain.pop(); return; }
    if (s[0] === '{') { chain.push(++this.scopeCounter); this.statement(s.slice(1).trim(), file, chain); return; }
    if (s.endsWith('}')) { this.statement(s.slice(0, -1).trim(), file, chain); chain.pop(); return; }
    if ((m = /^ORG\s+(.+)$/i.exec(s))) { this.pc = val(m[1]); return; }
    if ((m = /^INCLUDE\s+"(.+)"$/.exec(s))) { this.file(path.join(this.dir, m[1]), chain); return; }
    if ((m = /^INCBIN\s+"(.+)"$/.exec(s))) { this.emit([...fs.readFileSync(path.join(this.dir, m[1]))], m[1], s); return; }
    if ((m = /^SAVE\s+"(.+?)"\s*,(.*)$/.exec(s))) { if (this.pass === 2) { const a = m[2].split(',').map(val); this.saves.push({ name: m[1], start: a[0], end: a[1], exec: a[2] }); } return; }
    if (/^(PRINT|OPT|\.opt)/i.test(s)) return;
    if ((m = /^ALIGN\s+(.+)$/i.exec(s))) { const n = val(m[1]); this.pc = Math.ceil(this.pc / n) * n; return; }
    if ((m = /^EQU([BWDS])\s*(.*)$/i.exec(s))) {
      const kind = m[1].toUpperCase();
      if (kind === 'S') { this.emit([...Buffer.from(m[2].slice(1, m[2].lastIndexOf('"')), 'latin1')], file, s); return; }
      const size = { B: 1, W: 2, D: 4 }[kind];
      const bytes = [];
      for (const part of m[2].split(',')) { const v = val(part); for (let i = 0; i < size; i++) bytes.push((v >> (8 * i)) & 0xff); }
      this.emit(bytes, file, s); return;
    }
    if ((m = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/.exec(s))) { if (!this.pass || this.pass) this.define(m[1], val(m[2]), chain.length ? chain[chain.length - 1] : null); return; }
    const mn = s.slice(0, 3).toUpperCase();
    const operand = s.slice(3).trim();
    if (mn in IMPLIED && operand === '') { this.emit([IMPLIED[mn]], file, s); return; }
    if (mn in BRANCH) {
      this.unresolved = false;
      const target = val(operand);
      const off = target - (this.pc + 2);
      if (this.pass === 2 && (off < -128 || off > 127)) throw new Error(`branch out of range: ${s} (${off})`);
      this.emit([BRANCH[mn], off], file, s); return;
    }
    const table = MODES[mn];
    if (!table) throw new Error(`unknown statement "${s}" in ${file}`);
    if (operand === '' || operand.toUpperCase() === 'A' && table.acc !== undefined) {
      if (table.acc === undefined) throw new Error(`missing operand: ${s}`);
      this.emit([table.acc], file, s); return;
    }
    const word = (op, v) => this.emit([op, v & 0xff, (v >> 8) & 0xff], file, s);
    if (operand[0] === '#') { this.emit([table.imm, val(operand.slice(1))], file, s); return; }
    if ((m = /^\((.*)\)\s*,\s*[Yy]$/.exec(operand))) { this.emit([table.iny, val(m[1])], file, s); return; }
    if ((m = /^\((.*),\s*[Xx]\s*\)$/.exec(operand))) { this.emit([table.inx, val(m[1])], file, s); return; }
    if (mn === 'JMP' && (m = /^\((.*)\)$/.exec(operand))) { word(table.ind, val(m[1])); return; }
    let index = '', expr = operand;
    if ((m = /^(.*),\s*([XxYy])$/.exec(operand))) { expr = m[1]; index = m[2].toLowerCase(); }
    this.unresolved = false;
    const v = val(expr) & 0xffff;
    const site = `${file}|${this.pc}`;
    if (this.pass === 1 && this.unresolved) this.forward.add(site);
    const zpMode = index ? 'zp' + index : 'zp', absMode = index ? 'ab' + index : 'abs';
    if (!this.forward.has(site) && v < 256 && table[zpMode] !== undefined) { this.emit([table[zpMode], v], file, s); return; }
    if (table[absMode] !== undefined) { word(table[absMode], v); return; }
    if (table[zpMode] !== undefined) { this.emit([table[zpMode], v], file, s); return; }
    throw new Error(`no addressing mode for ${s}`);
  }

  file(filename, chain = []) {
    const lines = fs.readFileSync(filename, 'latin1').split(/\r?\n/);
    for (const line of lines) for (const st of statements(line)) {
      try { this.statement(st, path.basename(filename), chain); }
      catch (e) { throw new Error(`${path.basename(filename)}: ${line.trim()}\n  ${e.message}`); }
    }
  }

  /** Two-pass assembly of a BeebAsm project. */
  build(filename, predefined = {}) {
    this.dir = path.dirname(filename);
    this.forward = new Set();
    for (const pass of [1, 2]) {
      this.pass = pass; this.pc = 0; this.scopeCounter = 0;
      for (const [k, v] of Object.entries(predefined)) this.globals.set(k, v);
      this.file(filename);
    }
    return this;
  }
}
