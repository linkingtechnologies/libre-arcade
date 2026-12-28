// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Two pass 6502 assembler for the MAC/65 subset used by Ant-Eater. files(name) returns the source text.

const T = {
  ADC: { imm: 0x69, zp: 0x65, zpx: 0x75, abs: 0x6d, abx: 0x7d, aby: 0x79, inx: 0x61, iny: 0x71 },
  AND: { imm: 0x29, zp: 0x25, zpx: 0x35, abs: 0x2d, abx: 0x3d, aby: 0x39, inx: 0x21, iny: 0x31 },
  ASL: { acc: 0x0a, zp: 0x06, zpx: 0x16, abs: 0x0e, abx: 0x1e },
  CMP: { imm: 0xc9, zp: 0xc5, zpx: 0xd5, abs: 0xcd, abx: 0xdd, aby: 0xd9, inx: 0xc1, iny: 0xd1 },
  CPX: { imm: 0xe0, zp: 0xe4, abs: 0xec }, CPY: { imm: 0xc0, zp: 0xc4, abs: 0xcc },
  DEC: { zp: 0xc6, zpx: 0xd6, abs: 0xce, abx: 0xde }, INC: { zp: 0xe6, zpx: 0xf6, abs: 0xee, abx: 0xfe },
  EOR: { imm: 0x49, zp: 0x45, zpx: 0x55, abs: 0x4d, abx: 0x5d, aby: 0x59, inx: 0x41, iny: 0x51 },
  ORA: { imm: 0x09, zp: 0x05, zpx: 0x15, abs: 0x0d, abx: 0x1d, aby: 0x19, inx: 0x01, iny: 0x11 },
  LDA: { imm: 0xa9, zp: 0xa5, zpx: 0xb5, abs: 0xad, abx: 0xbd, aby: 0xb9, inx: 0xa1, iny: 0xb1 },
  LDX: { imm: 0xa2, zp: 0xa6, zpy: 0xb6, abs: 0xae, aby: 0xbe }, LDY: { imm: 0xa0, zp: 0xa4, zpx: 0xb4, abs: 0xac, abx: 0xbc },
  LSR: { acc: 0x4a, zp: 0x46, zpx: 0x56, abs: 0x4e, abx: 0x5e }, ROL: { acc: 0x2a, zp: 0x26, zpx: 0x36, abs: 0x2e, abx: 0x3e },
  SBC: { imm: 0xe9, zp: 0xe5, zpx: 0xf5, abs: 0xed, abx: 0xfd, aby: 0xf9, inx: 0xe1, iny: 0xf1 },
  STA: { zp: 0x85, zpx: 0x95, abs: 0x8d, abx: 0x9d, aby: 0x99, inx: 0x81, iny: 0x91 },
  STX: { zp: 0x86, zpy: 0x96, abs: 0x8e }, STY: { zp: 0x84, zpx: 0x94, abs: 0x8c },
  JMP: { abs: 0x4c, ind: 0x6c }, JSR: { abs: 0x20 },
  BCC: { rel: 0x90 }, BCS: { rel: 0xb0 }, BEQ: { rel: 0xf0 }, BMI: { rel: 0x30 }, BNE: { rel: 0xd0 }, BPL: { rel: 0x10 },
  CLC: { imp: 0x18 }, CLD: { imp: 0xd8 }, DEX: { imp: 0xca }, DEY: { imp: 0x88 }, INX: { imp: 0xe8 }, INY: { imp: 0xc8 },
  PHA: { imp: 0x48 }, PLA: { imp: 0x68 }, RTI: { imp: 0x40 }, RTS: { imp: 0x60 }, SEC: { imp: 0x38 }, SED: { imp: 0xf8 },
  TAX: { imp: 0xaa }, TAY: { imp: 0xa8 }, TXA: { imp: 0x8a }, TXS: { imp: 0x9a }, TYA: { imp: 0x98 },
};

// split a source line into label / op / argument, dropping the comment
export function parse(line) {
  const m = /^(\d+) (.*)$/.exec(line);
  if (!m) throw new Error('bad line: ' + line);
  const n = Number(m[1]);
  let s = m[2], quoted = false, cut = s.length;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '"') quoted = !quoted;
    else if (s[i] === ';' && !quoted) { cut = i; break; }
  }
  s = s.slice(0, cut).replace(/\s+$/, '');
  if (!s) return { n, label: '', op: '', arg: '' };
  let label = '';
  if (!/^\s/.test(s)) { const w = /^(\S+)\s*(.*)$/.exec(s); label = w[1]; s = w[2]; } else s = s.trim();
  if (label === '*=') { s = `*= ${s}`; label = ''; }
  const w = /^(\S+)\s*(.*)$/.exec(s);
  return { n, label, op: w ? w[1] : '', arg: w ? w[2].trim() : '' };
}

export function assemble(files, root, log = [], patch = {}) {
  const sym = new Map();
  const read = (name) => files(name).split('\n').filter((l) => l !== '').map((l) => { const k = `${name.toLowerCase()}:${parseInt(l, 10)}`; return patch[k] === undefined ? [l] : patch[k].split('\n').map((x) => `${parseInt(l, 10)} ${x}`); }).flat();
  let mem, pc, owner, forward;
  const sizes = new Map();
  for (const pass of [1, 2]) {
    mem = new Map(); owner = new Map(); pc = 0;
    let index = 0;
    const value = (expr, where) => {
      let e = expr.trim(), pick = null;
      if (e[0] === '<' || e[0] === '>') { pick = e[0]; e = e.slice(1).trim(); }
      let total = 0, sign = 1;
      for (const part of e.split(/([+-])/).map((x) => x.trim()).filter((x) => x !== '')) {
        if (part === '+') { sign = 1; continue; }
        if (part === '-') { sign = -1; continue; }
        let v;
        if (/^\$[0-9A-F]+$/i.test(part)) v = parseInt(part.slice(1), 16);
        else if (/^[0-9]+$/.test(part)) v = Number(part);
        else if (part === '*') v = pc;
        else if (sym.has(part)) v = sym.get(part);
        else { forward = true; if (pass === 2) throw new Error(`undefined ${part} at ${where}`); v = 0; }
        total += sign * v;
      }
      if (pick === '<') total &= 0xff;
      if (pick === '>') total = (total >> 8) & 0xff;
      return total & 0xffff;
    };
    const emit = (b, where) => { if (pass === 2) { if (mem.has(pc)) log.push(`overlap at $${pc.toString(16)}: ${owner.get(pc)} / ${where}`); mem.set(pc, b & 0xff); owner.set(pc, where); } pc++; };
    const run = (name) => {
      for (const line of read(name)) {
        const { n, label, op, arg } = parse(line);
        const where = `${name}:${n}`;
        const key = index++;
        if (op === '=') { sym.set(label, value(arg, where)); continue; }
        if (op === '*=') { pc = value(arg, where); if (label) sym.set(label, pc); continue; }
        if (label) {
          if (pass === 1 && sym.has(label)) log.push(`label defined twice: ${label} at ${where}`);
          if (pass === 2 && sym.get(label) !== pc) log.push(`phase error ${label} at ${where}`);
          if (pass === 1) sym.set(label, pc);
        }
        if (!op || op === '.OPT') continue;
        if (op === '.INCLUDE') { run(arg.replace(/^#D:/, '')); continue; }
        if (op === '.BYTE' || op === '.SBYTE') {
          let offset = 0;
          for (const item of arg.match(/"[^"]*"|[^,]+/g)) {
            if (item.startsWith('+')) { offset = value(item.slice(1), where); continue; }
            const bytes = item.startsWith('"') ? [...item.slice(1, -1)].map((c) => c.charCodeAt(0)) : [value(item, where)];
            for (let b of bytes) {
              if (op === '.SBYTE') { const lo = b & 0x7f; b = (b & 0x80) | (lo < 0x20 ? lo + 0x40 : lo < 0x60 ? lo - 0x20 : lo); }
              emit(b + offset, where);
            }
          }
          continue;
        }
        const t = T[op];
        if (!t) throw new Error(`unknown ${op} at ${where}`);
        let mode, v = 0, a = arg;
        forward = false;
        if (t.imp !== undefined) mode = 'imp';
        else if (t.rel !== undefined) { mode = 'rel'; v = value(a, where); }
        else if (a === 'A') mode = 'acc';
        else if (a.startsWith('#')) { mode = 'imm'; v = value(a.slice(1), where); }
        else if (/,X\)$/.test(a)) { mode = 'inx'; v = value(a.slice(1, -3), where); }
        else if (/\),Y$/.test(a)) { mode = 'iny'; v = value(a.slice(1, -3), where); }
        else if (/^\(.*\)$/.test(a)) { mode = 'ind'; v = value(a.slice(1, -1), where); }
        else {
          const idx = /,([XY])$/.exec(a);
          if (idx) a = a.slice(0, -2);
          v = value(a, where);
          const suffix = idx ? idx[1].toLowerCase() : '';
          let zero = v < 0x100 && !forward && t['zp' + suffix] !== undefined;
          if (pass === 1) sizes.set(key, zero); else zero = sizes.get(key);
          mode = (zero ? 'zp' : 'ab') + (zero ? suffix : suffix || 's');
        }
        if (t[mode] === undefined) throw new Error(`no mode ${mode} for ${op} ${arg} at ${where}`);
        const branch = pc + 2;
        emit(t[mode], where);
        if (mode === 'rel') { const d = v - branch; if (pass === 2 && (d < -128 || d > 127)) log.push(`branch out of range at ${where}`); emit(d, where); }
        else if (['imm', 'zp', 'zpx', 'zpy', 'inx', 'iny'].includes(mode)) emit(v, where);
        else if (!['imp', 'acc'].includes(mode)) { emit(v, where); emit(v >> 8, where); }
      }
    };
    run(root);
  }
  return { mem, sym, owner, log };
}

