// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Detokenizer for MAC/65 SAVE files. The token table was learnt from this game's own paired files
// (tokenized on the disk, listed as text upstream); an unknown token is reported, never guessed.

const OPS = {
  0x0b: '.BYTE', 0x0c: '.SBYTE', 0x0f: '.OPT', 0x11: '.INCLUDE', 0x1d: '*=', 0x1e: '=',
  0x20: 'JSR', 0x21: 'JMP', 0x22: 'DEC', 0x23: 'INC', 0x24: 'LDX', 0x25: 'LDY', 0x26: 'STX', 0x27: 'STY',
  0x28: 'CPX', 0x29: 'CPY', 0x2c: 'CLC', 0x2d: 'CLD', 0x30: 'DEX', 0x31: 'DEY', 0x32: 'INX', 0x33: 'INY',
  0x35: 'PHA', 0x37: 'PLA', 0x39: 'RTI', 0x3a: 'RTS', 0x3b: 'SEC', 0x3c: 'SED', 0x3e: 'TAX', 0x3f: 'TAY',
  0x41: 'TXA', 0x42: 'TXS', 0x43: 'TYA', 0x44: 'BCC', 0x45: 'BCS', 0x46: 'BEQ', 0x47: 'BMI', 0x48: 'BNE',
  0x49: 'BPL', 0x4c: 'ORA', 0x4d: 'AND', 0x4e: 'EOR', 0x4f: 'ADC', 0x50: 'STA', 0x51: 'LDA', 0x52: 'CMP',
  0x53: 'SBC', 0x54: 'ASL', 0x55: 'ROL', 0x56: 'LSR',
};
// operand punctuation
const PUNCT = { 0x12: '+', 0x13: '-', 0x1c: '>', 0x34: ' <', 0x35: ' >', 0x40: '(', 0x36: ',X)', 0x37: '),Y', 0x38: ',Y', 0x39: ',X', 0x3a: ')', 0x3b: '(', 0x3d: ',', 0x3e: '#', 0x3f: 'A' };
const unknown = new Map();
const hex = (v, w) => '$' + v.toString(16).toUpperCase().padStart(w, '0');

export function lines(buf) {
  if (buf[0] !== 0xfe || buf[1] !== 0xfe) throw new Error('not a MAC/65 SAVE file');
  const length = buf.readUInt16LE(2);
  const out = [];
  for (let p = 4; p < 4 + length; p += buf[p + 2]) out.push({ n: buf.readUInt16LE(p), body: buf.subarray(p + 3, p + buf[p + 2]) });
  return out;
}
function operand(b, i, ctx) {
  let s = '';
  while (i < b.length) {
    const t = b[i];
    if (t & 0x80) { const n = t & 0x7f; s += b.toString('latin1', i + 1, i + 1 + n); i += 1 + n; continue; }
    if (t === 0x05) { s += hex(b.readUInt16LE(i + 1), 4); i += 3; continue; }
    if (t === 0x06) { s += hex(b[i + 1], 2); i += 2; continue; }
    if (t === 0x07) { s += String(b.readUInt16LE(i + 1)); i += 3; continue; }
    if (t === 0x08) { s += String(b[i + 1]); i += 2; continue; }
    if (t === 0x0a) { s += "'" + String.fromCharCode(b[i + 1]); i += 2; continue; }
    if (t === 0x41) { const n = b[i + 1] & 0x7f; s += '"' + b.toString('latin1', i + 2, i + 2 + n) + '"'; i += 2 + n; if (b[i] === 0x41) i += 1; continue; }
    if (t === 0x3b && b[i + 1] === 0x3b) { s += ' ' + b.toString('latin1', i + 1); break; }
    if (PUNCT[t] !== undefined) { s += PUNCT[t]; i += 1; continue; }
    unknown.set(t, unknown.get(t) ?? ctx);
    s += `{${t.toString(16)}}`; i += 1;
  }
  return s;
}
export function detok(body) {
  let i = 0, label = '';
  if (body[0] & 0x80) { const n = body[0] & 0x7f; label = body.toString('latin1', 1, 1 + n); i = 1 + n; }
  if (i >= body.length) return { label, op: '', arg: '', comment: '' };
  const t = body[i++];
  if (t === 0x0f) return { label, op: '.OPT', arg: ({ '4549': 'NO LIST' })[body.toString('hex', i)] ?? `{${body.toString('hex', i)}}`, comment: '' };
  if (t === 0x58) return { label, op: '', arg: '', comment: body.toString('latin1', i) };
  const op = OPS[t] ?? (unknown.set(t, 'opcode ' + body.toString('hex')), `{op${t.toString(16)}}`);
  return { label, op, arg: operand(body, i, body.toString('hex')), comment: '' };
}
export { unknown };
