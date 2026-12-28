// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// MAC/65: detokenizer and an assembler for the subset these sources use (not a general replacement).

export const hex = (v, n = 2) => v.toString(16).toUpperCase().padStart(n, '0');

// ---- MAC/65 tokenized source ----
const MNEMONIC = { 0x09: '.WORD', 0x0b: '.BYTE', 0x0c: '.SBYTE', 0x0f: '.OPT', 0x11: '.INCLUDE', 0x1d: '*=', 0x1e: '=' };
const run = (from, names) => names.split(' ').forEach((n, i) => { MNEMONIC[from + i] = n; });
run(0x20, 'JSR JMP DEC INC LDX LDY STX STY CPX CPY BIT');
run(0x44, 'BCC BCS BEQ BMI BNE BPL');
run(0x4c, 'ORA AND EOR ADC STA LDA CMP SBC ASL ROL LSR ROR');
Object.assign(MNEMONIC, {
  0x2c: 'CLC', 0x2d: 'CLD', 0x30: 'DEX', 0x31: 'DEY', 0x32: 'INX', 0x33: 'INY', 0x35: 'PHA', 0x37: 'PLA', 0x39: 'RTI',
  0x3a: 'RTS', 0x3b: 'SEC', 0x3c: 'SED', 0x3e: 'TAX', 0x3f: 'TAY', 0x41: 'TXA', 0x42: 'TXS', 0x43: 'TYA',
});
const OPERATOR = {
  0x12: '+', 0x13: '-', 0x14: '*', 0x15: '/', 0x34: ' <', 0x35: ' >', 0x36: '<', 0x37: '),Y', 0x38: ',Y', 0x39: ',X',
  0x3d: ',', 0x3e: '#', 0x3f: 'A', 0x40: '(', 0x41: '"', 0x45: 'NO ', 0x49: 'LIST', 0x1b: '',
};

export function detokenizeLine(b) {
  if (b[0] === 0x58) return b.toString('latin1', 1);
  let out = '';
  let i = 0;
  if (b[0] >= 0x80) { i = 1 + (b[0] & 0x7f); out = b.toString('latin1', 1, i); }
  if (i >= b.length) return out;
  if (b[i] === 0x58) return `${out} ${b.toString('latin1', i + 1)}`;
  const op = b[i++];
  if (!(op in MNEMONIC)) throw new Error(`unknown mnemonic token ${hex(op)}`);
  out += ` ${MNEMONIC[op]}`;
  let a = '';
  while (i < b.length) {
    const t = b[i++];
    if (t >= 0x80) { a += b.toString('latin1', i, i + (t & 0x7f)); i += t & 0x7f; }
    else if (t === 0x05) { a += `$${hex(b[i] | (b[i + 1] << 8), 4)}`; i += 2; }
    else if (t === 0x06) a += `$${hex(b[i++])}`;
    else if (t === 0x07) { a += String(b[i] | (b[i + 1] << 8)); i += 2; }
    else if (t === 0x08) a += String(b[i++]);
    else if (t === 0x58 || t === 0x3b) { a += ` ${b.toString('latin1', i)}`; break; }
    else if (t in OPERATOR) a += OPERATOR[t];
    else throw new Error(`unknown operand token ${hex(t)}`);
  }
  return a ? `${out} ${a}` : out;
}

// Atari binary load file
export function segments(data) {
  const memory = new Map();
  for (let i = 0; i + 4 <= data.length;) {
    const start = data.readUInt16LE(i);
    i += 2;
    if (start === 0xffff) continue;
    const end = data.readUInt16LE(i);
    i += 2;
    for (let a = start; a <= end; a++) memory.set(a, data[i++]);
  }
  return memory;
}

// `file` returns the bytes of a disk file by name.
export function mac65(file) {
  function source(name) {
    const d = file(name);
    if (d.readUInt16LE(0) !== 0xfefe) throw new Error(`${name} is not tokenized MAC/65`);
    const end = 4 + d.readUInt16LE(2);
    const lines = [];
    for (let i = 4; i < end; i += d[i + 2]) {
      const tokens = d.subarray(i + 3, i + d[i + 2]);
      lines.push({ number: d.readUInt16LE(i), comment: tokens[0] === 0x58, text: detokenizeLine(tokens) });
    }
    return lines;
  }

  // ---- assembler for the subset of MAC/65 these sources use ----
  // imm zp zpx zpy abs absx absy (ind,x) (ind),y ; -1 = no such mode
  const MODES = {
    ADC: [0x69, 0x65, 0x75, -1, 0x6d, 0x7d, 0x79, 0x61, 0x71], AND: [0x29, 0x25, 0x35, -1, 0x2d, 0x3d, 0x39, 0x21, 0x31],
    CMP: [0xc9, 0xc5, 0xd5, -1, 0xcd, 0xdd, 0xd9, 0xc1, 0xd1], EOR: [0x49, 0x45, 0x55, -1, 0x4d, 0x5d, 0x59, 0x41, 0x51],
    LDA: [0xa9, 0xa5, 0xb5, -1, 0xad, 0xbd, 0xb9, 0xa1, 0xb1], ORA: [0x09, 0x05, 0x15, -1, 0x0d, 0x1d, 0x19, 0x01, 0x11],
    SBC: [0xe9, 0xe5, 0xf5, -1, 0xed, 0xfd, 0xf9, 0xe1, 0xf1], STA: [-1, 0x85, 0x95, -1, 0x8d, 0x9d, 0x99, 0x81, 0x91],
    LDX: [0xa2, 0xa6, -1, 0xb6, 0xae, -1, 0xbe], LDY: [0xa0, 0xa4, 0xb4, -1, 0xac, 0xbc], STX: [-1, 0x86, -1, 0x96, 0x8e],
    STY: [-1, 0x84, 0x94, -1, 0x8c], CPX: [0xe0, 0xe4, -1, -1, 0xec], CPY: [0xc0, 0xc4, -1, -1, 0xcc], BIT: [-1, 0x24, -1, -1, 0x2c],
    ASL: [-1, 0x06, 0x16, -1, 0x0e, 0x1e], LSR: [-1, 0x46, 0x56, -1, 0x4e, 0x5e], ROL: [-1, 0x26, 0x36, -1, 0x2e, 0x3e],
    ROR: [-1, 0x66, 0x76, -1, 0x6e, 0x7e], DEC: [-1, 0xc6, 0xd6, -1, 0xce, 0xde], INC: [-1, 0xe6, 0xf6, -1, 0xee, 0xfe],
  };
  const ACCUMULATOR = { ASL: 0x0a, LSR: 0x4a, ROL: 0x2a, ROR: 0x6a };
  const IMPLIED = {
    CLC: 0x18, CLD: 0xd8, DEX: 0xca, DEY: 0x88, INX: 0xe8, INY: 0xc8, PHA: 0x48, PLA: 0x68, RTI: 0x40, RTS: 0x60,
    SEC: 0x38, SED: 0xf8, TAX: 0xaa, TAY: 0xa8, TXA: 0x8a, TXS: 0x9a, TYA: 0x98,
  };
  const BRANCH = { BCC: 0x90, BCS: 0xb0, BEQ: 0xf0, BMI: 0x30, BNE: 0xd0, BPL: 0x10 };

  const withIncludes = (name) => source(name).flatMap((l) => (
    l.text.includes('.INCLUDE') ? withIncludes(l.text.split(':')[1].trim()) : [l]
  ));
  function stripComment(s) {
    let quoted = false;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '"') quoted = !quoted;
      else if (s[i] === ';' && !quoted) return s.slice(0, i);
    }
    return s;
  }
  const items = (a) => a.match(/(?:"[^"]*"|[^,])+/g).map((x) => x.trim());
  // ATASCII to ANTIC screen code, inverse bit kept
  const screenCode = (c) => {
    const x = c & 0x7f;
    return (x >= 0x20 && x < 0x60 ? x - 0x20 : x < 0x20 ? x + 0x40 : x) | (c & 0x80);
  };

  function assemble(main) {
    const lines = withIncludes(main).filter((l) => !l.comment);
    const symbols = {};
    let memory;
    for (let pass = 1; pass <= 3; pass++) {
      memory = new Map();
      let pc = 0;
      const value = (expression) => {
        const e = expression.trim();
        if (e[0] === '<' || e[0] === '>') {
          const v = value(e.slice(1));
          return v === null ? null : e[0] === '<' ? v & 0xff : v >> 8;
        }
        let total = 0;
        let sign = 1;
        for (const t of e.split(/([+-])/).map((x) => x.trim())) {
          if (t === '+' || t === '-') { sign = t === '+' ? 1 : -1; continue; }
          const v = t[0] === '$' ? parseInt(t.slice(1), 16) : /^\d+$/.test(t) ? Number(t) : symbols[t] ?? null;
          if (v === null) { if (pass > 1) throw new Error(`undefined symbol ${t}`); return null; }
          total += sign * v;
        }
        return total & 0xffff;
      };
      const emit = (...bytes) => bytes.forEach((b) => {
        if (memory.has(pc)) throw new Error(`overlap at ${hex(pc, 4)}`);
        memory.set(pc++, b & 0xff);
      });
      const word = (v) => [v & 0xff, v >> 8];
      for (const line of lines) {
        let s = stripComment(line.text).trimEnd();
        let label = '';
        if (s && s[0] !== ' ') { [label] = s.split(' '); s = s.slice(label.length); }
        s = s.trim();
        const m = s.split(' ')[0];
        const a = s.slice(m.length).trim();
        if (m === '=') { symbols[label] = value(a); continue; }
        if (label) symbols[label] = pc;
        if (!m || m === '.OPT') continue;
        if (m === '*=') pc = value(a);
        else if (m === '.BYTE') {
          for (const it of items(a)) emit(...(it[0] === '"' ? Buffer.from(it.slice(1, -1), 'latin1') : [value(it) ?? 0]));
        } else if (m === '.SBYTE') {
          let offset = 0;
          for (const it of items(a)) {
            if (it[0] === '+') offset = value(it.slice(1));
            else if (it[0] === '"') emit(...[...Buffer.from(it.slice(1, -1), 'latin1')].map((c) => screenCode(c) + offset));
            else emit((value(it) ?? 0) + offset);
          }
        } else if (m === '.WORD') for (const it of items(a)) emit(...word(value(it) ?? 0));
        else if (m in IMPLIED) emit(IMPLIED[m]);
        else if (m in BRANCH) {
          const target = value(a);
          const delta = target === null ? 0 : target - (pc + 2);
          if (pass === 3 && (delta < -128 || delta > 127)) throw new Error(`branch out of range, line ${line.number}`);
          emit(BRANCH[m], delta);
        } else if (m === 'JMP' || m === 'JSR') emit(m === 'JMP' ? 0x4c : 0x20, ...word(value(a) ?? 0));
        else if (a === 'A' && m in ACCUMULATOR) emit(ACCUMULATOR[m]);
        else {
          const op = MODES[m];
          const mode = (i) => op[i] ?? -1;
          const direct = (zp, abs, expression) => {
            const v = value(expression);
            if (mode(zp) >= 0 && v !== null && v < 0x100) emit(mode(zp), v);
            else if (mode(abs) >= 0) emit(mode(abs), ...word(v ?? 0));
            else emit(mode(zp), v ?? 0);
          };
          if (a[0] === '#') emit(mode(0), value(a.slice(1)) ?? 0);
          else if (a[0] === '(' && a.endsWith('),Y')) emit(mode(8), value(a.slice(1, -3)) ?? 0);
          else if (a[0] === '(' && a.endsWith(',X)')) emit(mode(7), value(a.slice(1, -3)) ?? 0);
          else if (a.endsWith(',X')) direct(2, 5, a.slice(0, -2));
          else if (a.endsWith(',Y')) direct(3, 6, a.slice(0, -2));
          else direct(1, 4, a);
        }
      }
    }
    return { memory, symbols };
  }
  return { source, assemble };
}
