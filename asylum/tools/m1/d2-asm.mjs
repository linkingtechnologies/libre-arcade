// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Archaeological tool (M1): runs Asylum's D2, a BBC BASIC V program with inline ARM2 assembler, far enough to assemble
// it, the way RISC OS BASIC did, so the bytes can be compared with the shipped object code (GameCode).
//
// Only the BASIC that D2 actually uses is implemented: assignments, DIM, FOR/NEXT, IF/THEN, CASE/WHEN, ERROR, REM, the
// [ ] assembler brackets, and calls of the program's own DEF FN functions, whose bodies are run from D2 itself (each D2
// version defines FNmessage slightly differently). SYS, *commands and ON ERROR are skipped; OSCLI "SAVE ..." ends the
// run, as it ends assembly in D2. Expressions follow BASIC V operator priorities.
//
// Two BASIC V rules are taken from what the shipped GameCode shows, not from BASIC's own source: P% is word-aligned
// before an instruction without writing the skipped bytes (ALIGN does the same), and a branch to a label left on an odd
// address lands on the next word. Bytes never written on the last pass are reported (written[] = 0).
//
// Known limits, reported rather than hidden:
//  - RND: D2 fills two small colour tables with RND at assembly time. Those bytes cannot be reproduced; the tool
//    records their addresses (rndRanges) so a comparison can skip them.
//  - SIN/COS: evaluated in IEEE double precision; RISC OS BASIC V used 5-byte floats. A different last bit can change
//    a truncated table entry. A comparison shows any such case.
//  - SWI numbers: taken from the SWI tables of the game's own modules when given (opts.swis), otherwise left as
//    unresolved names for the caller to infer.
//  - The address BASIC's DIM gave the code: opts.codeAddress (only one word of the program depends on it).

const CONDS = ['EQ', 'NE', 'CS', 'CC', 'MI', 'PL', 'VS', 'VC', 'HI', 'LS', 'GE', 'LT', 'GT', 'LE', 'AL', 'NV'];
const COND = Object.fromEntries(CONDS.map((c, i) => [c, i]));
COND.HS = 2; COND.LO = 3;
const DP = { AND: 0, EOR: 1, SUB: 2, RSB: 3, ADD: 4, ADC: 5, SBC: 6, RSC: 7, TST: 8, TEQ: 9, CMP: 10, CMN: 11, ORR: 12, MOV: 13, BIC: 14, MVN: 15 };
const SHIFT = { LSL: 0, ASL: 0, LSR: 1, ASR: 2, ROR: 3 };
const STACK = { // [L=1 load][mode] -> P,U bits
  IA: [0, 1], IB: [1, 1], DA: [0, 0], DB: [1, 0],
  L: { FD: [0, 1], ED: [1, 1], FA: [0, 0], EA: [1, 0] },
  S: { FD: [1, 0], ED: [0, 0], FA: [1, 1], EA: [0, 1] },
};

const toInt = (v) => {
  if (typeof v === 'string') throw new Error('type mismatch: string where a number was expected');
  if (!Number.isFinite(v)) throw new Error('number too big');
  const t = Math.trunc(v);
  if (t > 0xffffffff || t < -0x80000000) throw new Error('number too big');
  return t | 0;
};

class Stop extends Error {}

export function assembleD2(text, opts = {}) {
  const lines = text.split('\n').filter((l) => l.length).map((l) => {
    const m = /^\s*(\d+) ?(.*)$/.exec(l);
    return { num: +m[1], text: m[2] };
  });
  const vars = new Map();
  const mem = new Map(); // address -> byte
  const lineOf = new Map(); // address -> D2 line number of the statement that emitted it
  const rndRanges = [];
  const swiUses = []; // {addr, name, cond}
  const notes = [];
  const labelLines = new Map(); // label -> D2 line where it is defined
  let opt = 0;
  let pass = 0;
  let heap = 0x00100000;
  let curLine = 0;
  let usedRnd = false;
  let undefinedSeen = false;

  const getVar = (name) => {
    if (vars.has(name)) return vars.get(name);
    if ((opt & 2) === 0) { undefinedSeen = true; return name.endsWith('$') ? '' : 0; }
    throw new Error(`No such variable ${name}`);
  };
  const P = () => toInt(getVar('P%'));
  const emitByte = (b) => {
    const a = P() >>> 0;
    mem.set(a, b & 0xff);
    lineOf.set(a, curLine);
    vars.set('P%', (a + 1) | 0);
  };
  const emitWord = (w) => { for (let i = 0; i < 4; i++) emitByte(w >>> (8 * i)); };

  // ---- expressions ------------------------------------------------------------------------------------------------
  function expr(s, pos) { // returns [value, pos]
    const st = { s, p: pos };
    const v = orLevel(st);
    return [v, st.p];
  }
  const ws = (st) => { while (st.s[st.p] === ' ') st.p++; };
  const peekWord = (st, w) => { ws(st); return st.s.startsWith(w, st.p); };
  function orLevel(st) {
    let a = andLevel(st);
    for (;;) {
      if (peekWord(st, 'OR')) { st.p += 2; a = toInt(a) | toInt(andLevel(st)); }
      else if (peekWord(st, 'EOR')) { st.p += 3; a = toInt(a) ^ toInt(andLevel(st)); }
      else return a;
    }
  }
  function andLevel(st) {
    let a = relLevel(st);
    while (peekWord(st, 'AND')) { st.p += 3; a = toInt(a) & toInt(relLevel(st)); }
    return a;
  }
  function relLevel(st) {
    let a = addLevel(st);
    for (;;) {
      ws(st);
      const r = st.s.slice(st.p, st.p + 3);
      let op = null;
      for (const o of ['>>>', '<<', '>>', '<=', '>=', '<>', '=', '<', '>']) if (r.startsWith(o)) { op = o; break; }
      if (!op) return a;
      st.p += op.length;
      const b = addLevel(st);
      switch (op) {
        case '<<': a = toInt(a) << (toInt(b) & 0xff); if (toInt(b) >= 32) a = 0; break;
        case '>>': a = toInt(b) >= 32 ? (toInt(a) < 0 ? -1 : 0) : toInt(a) >> toInt(b); break;
        case '>>>': a = toInt(b) >= 32 ? 0 : (toInt(a) >>> toInt(b)) | 0; break;
        case '=': a = a === b ? -1 : 0; break;
        case '<>': a = a !== b ? -1 : 0; break;
        case '<': a = a < b ? -1 : 0; break;
        case '>': a = a > b ? -1 : 0; break;
        case '<=': a = a <= b ? -1 : 0; break;
        case '>=': a = a >= b ? -1 : 0; break;
      }
    }
  }
  function addLevel(st) {
    let a = mulLevel(st);
    for (;;) {
      ws(st);
      const c = st.s[st.p];
      if (c === '+') { st.p++; const b = mulLevel(st); a = typeof a === 'string' ? a + b : a + b; }
      else if (c === '-') { st.p++; a = a - mulLevel(st); }
      else return a;
    }
  }
  function mulLevel(st) {
    let a = powLevel(st);
    for (;;) {
      ws(st);
      const c = st.s[st.p];
      if (c === '*') { st.p++; a = a * powLevel(st); }
      else if (c === '/') { st.p++; a = a / powLevel(st); }
      else if (st.s.startsWith('DIV', st.p)) { st.p += 3; a = Math.trunc(toInt(a) / toInt(powLevel(st))) | 0; }
      else if (st.s.startsWith('MOD', st.p)) { st.p += 3; a = toInt(a) % toInt(powLevel(st)); }
      else return a;
    }
  }
  function powLevel(st) {
    let a = unary(st);
    while (peekWord(st, '^')) { st.p++; a = a ** unary(st); }
    return a;
  }
  function unary(st) {
    ws(st);
    const c = st.s[st.p];
    if (c === '-') { st.p++; return -unary(st); }
    if (c === '+') { st.p++; return unary(st); }
    if (st.s.startsWith('NOT', st.p)) { st.p += 3; return ~toInt(unary(st)); }
    return primary(st);
  }
  const args = (st, n) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      if (i) { ws(st); if (st.s[st.p] !== ',') throw new Error('missing ,'); st.p++; }
      out.push(orLevel(st));
    }
    ws(st);
    if (st.s[st.p] !== ')') throw new Error('missing )');
    st.p++;
    return out;
  };
  const argList = (st) => { // after '(': expressions up to the matching ')'
    const out = [];
    for (;;) {
      out.push(orLevel(st)); ws(st);
      if (st.s[st.p] === ',') { st.p++; continue; }
      if (st.s[st.p] === ')') { st.p++; return out; }
      throw new Error('missing )');
    }
  };
  function primary(st) {
    ws(st);
    const s = st.s;
    const c = s[st.p];
    if (c === '(') { st.p++; const v = orLevel(st); ws(st); if (s[st.p] !== ')') throw new Error('missing )'); st.p++; return v; }
    if (c === '&') {
      let q = st.p + 1; while (/[0-9A-Fa-f]/.test(s[q] ?? '')) q++;
      const v = parseInt(s.slice(st.p + 1, q), 16); st.p = q; return v | 0;
    }
    if (c === '%' && /[01]/.test(s[st.p + 1] ?? '')) {
      let q = st.p + 1; while (/[01]/.test(s[q] ?? '')) q++;
      const v = parseInt(s.slice(st.p + 1, q), 2); st.p = q; return v | 0;
    }
    if (/[0-9.]/.test(c ?? '')) {
      const m = /^(\d*\.?\d*)(E[-+]?\d+)?/.exec(s.slice(st.p));
      st.p += m[0].length;
      const v = Number(m[0]);
      return Number.isInteger(v) && Math.abs(v) <= 0x7fffffff ? v : v;
    }
    if (c === '"') {
      let q = st.p + 1, out = '';
      for (;;) {
        if (q >= s.length) throw new Error('missing "');
        if (s[q] === '"') { if (s[q + 1] === '"') { out += '"'; q += 2; continue; } q++; break; }
        out += s[q++];
      }
      st.p = q; return out;
    }
    const fn = (name) => s.startsWith(name, st.p) && (st.p += name.length, true);
    if (fn('SIN(')) return Math.sin(args(st, 1)[0]);
    if (fn('SIN')) return Math.sin(unary(st));
    if (fn('COS(')) return Math.cos(args(st, 1)[0]);
    if (fn('COS')) return Math.cos(unary(st));
    if (fn('PI')) return Math.PI;
    if (fn('TRUE')) return -1;
    if (fn('FALSE')) return 0;
    if (fn('RND(')) { const n = toInt(args(st, 1)[0]); usedRnd = true; return 1 + ((opts.rnd ? opts.rnd(n) : 0) % n); }
    if (fn('ASC')) { const v = unary(st); return v.length ? v.charCodeAt(0) : -1; }
    if (fn('LEN')) return String(unary(st)).length;
    if (fn('CHR$')) return String.fromCharCode(toInt(unary(st)) & 0xff);
    if (fn('MID$(')) { const [a, b, n] = argList(st); return a.substr(toInt(b) - 1, n === undefined ? undefined : toInt(n)); }
    if (s.startsWith('FN', st.p)) {
      const m = /^FN([A-Za-z_][A-Za-z0-9_]*)/.exec(s.slice(st.p));
      st.p += m[0].length; ws(st);
      let values = [];
      if (s[st.p] === '(') { st.p++; values = argList(st); }
      return invokeFN(m[1], values);
    }
    if (fn('INT')) return Math.floor(unary(st));
    if (fn('ABS')) return Math.abs(unary(st));
    const m = /^[A-Za-z_@`][A-Za-z0-9_@`]*[%$]?/.exec(s.slice(st.p));
    if (!m) throw new Error(`syntax error at "${s.slice(st.p, st.p + 20)}"`);
    st.p += m[0].length;
    return getVar(m[0]);
  }
  const evalExpr = (s) => {
    const [v, p] = expr(s, 0);
    if (s.slice(p).trim() !== '') throw new Error(`junk after expression: "${s.slice(p)}"`);
    return v;
  };

  // ---- assembler ---------------------------------------------------------------------------------------------------
  const reg = (t) => {
    t = t.trim();
    if (t === 'PC') return 15;
    if (t === 'LR') return 14;
    if (t === 'SP') return 13;
    const m = /^R(\d+)$/.exec(t);
    if (m && +m[1] < 16) return +m[1];
    const v = evalExpr(t); // BASIC allows an expression for a register
    if (v < 0 || v > 15) throw new Error(`bad register ${t}`);
    return v;
  };
  const splitTop = (s) => { // split by commas outside brackets, braces and quotes
    const out = []; let depth = 0, q = false, cur = '';
    for (const ch of s) {
      if (ch === '"') q = !q;
      if (!q && (ch === '(' || ch === '[' || ch === '{')) depth++;
      if (!q && (ch === ')' || ch === ']' || ch === '}')) depth--;
      if (!q && depth === 0 && ch === ',') { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur);
    return out.map((x) => x.trim());
  };
  const imm8 = (v) => {
    v >>>= 0;
    for (let r = 0; r < 16; r++) {
      const rot = (((v << (2 * r)) | (v >>> (32 - 2 * r))) >>> 0);
      const x = r === 0 ? v : rot;
      if (x < 256) return (r << 8) | x;
    }
    return -1;
  };
  const shiftOperand = (parts) => { // parts: ['R1'] or ['R1','LSL #3'] or ['R1','ASR R2'] or ['R1','RRX']
    const rm = reg(parts[0]);
    if (parts.length === 1) return rm;
    const sh = parts[1].trim();
    if (sh === 'RRX') return rm | (3 << 5);
    const m = /^(LSL|ASL|LSR|ASR|ROR)\s*(.*)$/.exec(sh);
    if (!m) throw new Error(`bad shift ${sh}`);
    const type = SHIFT[m[1]];
    const arg = m[2].trim();
    if (arg.startsWith('#')) {
      let n = toInt(evalExpr(arg.slice(1)));
      if ((type === 1 || type === 2) && n === 32) n = 0;
      if (n < 0 || n > 31) throw new Error(`bad shift amount ${n}`);
      return rm | (type << 5) | (n << 7);
    }
    return rm | (type << 5) | (1 << 4) | (reg(arg) << 8);
  };
  const operand2 = (parts) => {
    if (parts[0].startsWith('#')) {
      const v = toInt(evalExpr(parts[0].slice(1)));
      const e = imm8(v);
      if (e < 0) { if (opt & 2) throw new Error(`bad immediate constant ${v}`); return 1 << 25; }
      return (1 << 25) | e;
    }
    return shiftOperand(parts);
  };
  const parseSuffix = (rest, allowed) => { // cond and flag letters in any order
    let cond = 14; const flags = new Set(); let s = rest;
    while (s.length) {
      const c2 = s.slice(0, 2);
      if (c2 in COND && !flags.has('cond')) { cond = COND[c2]; flags.add('cond'); s = s.slice(2); continue; }
      const k = allowed.find((a) => s.startsWith(a));
      if (k) { flags.add(k); s = s.slice(k.length); continue; }
      return null;
    }
    return { cond, flags };
  };

  function instruction(mn, ops) {
    // BASIC V word-aligns P% before an instruction, without writing the skipped bytes
    if (P() & 3) vars.set('P%', (P() + 3) & ~3);
    const here = P();
    // branches
    let m = /^(BL|B)(.*)$/.exec(mn);
    if (m) {
      let link = m[1] === 'BL', suf = m[2];
      if (link && suf.length !== 0 && suf.length !== 2) { link = false; suf = mn.slice(1); }
      if (link && suf.length === 2 && !(suf in COND)) { link = false; suf = mn.slice(1); }
      if (!link && suf.length && !(suf in COND)) m = null; // BIC and the like
    }
    if (m) {
      let link = m[1] === 'BL', suf = m[2];
      if (link && suf.length !== 0 && suf.length !== 2) { link = false; suf = mn.slice(1); }
      if (link && suf.length === 2 && !(suf in COND)) { link = false; suf = mn.slice(1); }
      const cond = suf.length ? COND[suf] : 14;
      // a label left on an odd address by EQUB/EQUS, then auto-aligned past, is reached at the next word: observed in
      // the GameCode (BL checkifarm3); whether BASIC V aligns the label or the branch is not determined
      const target = (toInt(evalExpr(ops)) + 3) & ~3;
      const off = ((target - (here + 8)) >> 2) & 0xffffff;
      emitWord(((cond << 28) | (0b101 << 25) | (link ? 1 << 24 : 0) | off) >>> 0);
      return true;
    }
    if (mn.startsWith('SWI')) {
      const sfx = parseSuffix(mn.slice(3), []); if (!sfx) return false;
      const v = evalExpr(ops);
      let num;
      if (typeof v === 'string') {
        const x = v.startsWith('X');
        const base = x ? v.slice(1) : v;
        if (opts.swis && base in opts.swis) num = opts.swis[base] | (x ? 0x20000 : 0);
        else num = null;
        swiUses.push({ addr: here >>> 0, name: v, cond: sfx.cond, line: curLine, num });
        emitWord(((sfx.cond << 28) | (0xf << 24) | ((num ?? 0) & 0xffffff)) >>> 0);
      } else emitWord(((sfx.cond << 28) | (0xf << 24) | (toInt(v) & 0xffffff)) >>> 0);
      return true;
    }
    if (mn.startsWith('ADR')) {
      const sfx = parseSuffix(mn.slice(3), []); if (!sfx) return false;
      const [rd, e] = splitTop(ops);
      const off = toInt(evalExpr(e)) - (here + 8);
      const op = off >= 0 ? DP.ADD : DP.SUB;
      let enc = imm8(Math.abs(off));
      if (enc < 0) { if (opt & 2) throw new Error(`ADR out of range (${off})`); enc = 0; }
      emitWord(((sfx.cond << 28) | (1 << 25) | (op << 21) | (15 << 16) | (reg(rd) << 12) | enc) >>> 0);
      return true;
    }
    if (mn.startsWith('MUL') || mn.startsWith('MLA')) {
      const sfx = parseSuffix(mn.slice(3), ['S']); if (!sfx) return false;
      const r = splitTop(ops).map(reg);
      const acc = mn.startsWith('MLA');
      emitWord(((sfx.cond << 28) | (acc ? 1 << 21 : 0) | (sfx.flags.has('S') ? 1 << 20 : 0) | (r[0] << 16)
        | ((acc ? r[3] : 0) << 12) | (r[2] << 8) | (0b1001 << 4) | r[1]) >>> 0);
      return true;
    }
    m = /^(LDM|STM)(.*)$/.exec(mn);
    if (m) {
      const load = m[1] === 'LDM';
      let s = m[2], cond = 14;
      if (s.length === 4) { if (!(s.slice(0, 2) in COND)) return false; cond = COND[s.slice(0, 2)]; s = s.slice(2); }
      let pu = STACK[s] ?? (load ? STACK.L[s] : STACK.S[s]);
      if (!pu) return false;
      const mm = /^([^!,]+)(!?)\s*,\s*\{([^}]*)\}\s*(\^?)$/.exec(ops.trim());
      if (!mm) throw new Error(`bad register list ${ops}`);
      let list = 0;
      for (const item of mm[3].split(',')) {
        const r = item.trim().split('-').map(reg);
        for (let i = r[0]; i <= (r[1] ?? r[0]); i++) list |= 1 << i;
      }
      emitWord(((cond << 28) | (0b100 << 25) | (pu[0] << 24) | (pu[1] << 23) | (mm[4] ? 1 << 22 : 0)
        | (mm[2] ? 1 << 21 : 0) | (load ? 1 << 20 : 0) | (reg(mm[1]) << 16) | list) >>> 0);
      return true;
    }
    m = /^(LDR|STR)(.*)$/.exec(mn);
    if (m) {
      const sfx = parseSuffix(m[2], ['B', 'T']); if (!sfx) return false;
      const load = m[1] === 'LDR';
      const [rdS, ...restParts] = splitTop(ops);
      const rd = reg(rdS);
      const addr = restParts.join(',').trim();
      let word = (sfx.cond << 28) | (1 << 26) | (load ? 1 << 20 : 0) | (sfx.flags.has('B') ? 1 << 22 : 0) | (rd << 12);
      const bm = /^\[([^\]]*)\](.*)$/.exec(addr);
      if (!bm) { // PC-relative label
        const off = toInt(evalExpr(addr)) - (here + 8);
        if (Math.abs(off) > 4095 && (opt & 2)) throw new Error(`offset out of range ${off}`);
        word |= (1 << 24) | (off >= 0 ? 1 << 23 : 0) | (15 << 16) | (Math.abs(off) & 0xfff);
        emitWord(word >>> 0); return true;
      }
      const inside = splitTop(bm[1]);
      const after = bm[2].trim();
      const rn = reg(inside[0]);
      word |= rn << 16;
      const pre = !after.startsWith(',');
      let offParts = pre ? inside.slice(1) : splitTop(after.slice(1));
      if (pre) word |= 1 << 24;
      if (pre && after === '!') word |= 1 << 21;
      if (sfx.flags.has('T')) word |= 1 << 21;
      if (offParts.length === 0 || offParts[0] === '') { word |= 1 << 23; }
      else if (offParts[0].startsWith('#')) {
        const v = toInt(evalExpr(offParts[0].slice(1)));
        if (v >= 0) word |= 1 << 23;
        if (Math.abs(v) > 4095 && (opt & 2)) throw new Error(`offset out of range ${v}`);
        word |= Math.abs(v) & 0xfff;
      } else {
        let first = offParts[0];
        let up = true;
        if (first.startsWith('-')) { up = false; first = first.slice(1); }
        else if (first.startsWith('+')) first = first.slice(1);
        word |= (1 << 25) | (up ? 1 << 23 : 0) | shiftOperand([first, ...offParts.slice(1)]);
      }
      emitWord(word >>> 0);
      return true;
    }
    const base = mn.slice(0, 3);
    if (base in DP) {
      const sfx = parseSuffix(mn.slice(3), ['S', 'P']); if (!sfx) return false;
      const op = DP[base];
      const parts = splitTop(ops);
      let rd = 0, rn = 0, rest;
      if (op >= 8 && op <= 11) { rn = reg(parts[0]); rest = parts.slice(1); }
      else if (op === 13 || op === 15) { rd = reg(parts[0]); rest = parts.slice(1); }
      else { rd = reg(parts[0]); rn = reg(parts[1]); rest = parts.slice(2); }
      const s = (op >= 8 && op <= 11) || sfx.flags.has('S');
      if (sfx.flags.has('P')) rd = 15;
      emitWord(((sfx.cond << 28) | (op << 21) | (s ? 1 << 20 : 0) | (rn << 16) | (rd << 12) | operand2(rest)) >>> 0);
      return true;
    }
    return false;
  }

  function directive(mn, ops) {
    switch (mn) {
      case 'OPT': opt = toInt(evalExpr(ops)); return true;
      case 'ALIGN': vars.set('P%', (P() + 3) & ~3); return true; // the skipped bytes keep whatever memory held
      case 'EQUB': case 'DCB': { const r0 = usedRnd; usedRnd = false; const a = P(); emitByte(toInt(evalExpr(ops))); if (usedRnd) rndRanges.push([a >>> 0, P() >>> 0, curLine]); usedRnd = usedRnd || r0; return true; }
      case 'EQUW': case 'DCW': { const v = toInt(evalExpr(ops)); emitByte(v); emitByte(v >> 8); return true; }
      case 'EQUD': case 'DCD': { const a = P(); usedRnd = false; emitWord(toInt(evalExpr(ops))); if (usedRnd) rndRanges.push([a >>> 0, P() >>> 0, curLine]); return true; }
      case 'EQUS': case 'DCS': { const v = evalExpr(ops); for (const ch of String(v)) emitByte(ch.charCodeAt(0)); return true; }
      default: return false;
    }
  }

  // one assembler statement (no ':' inside except in strings); returns 'exit' at ']'
  function asmStatement(st) {
    let s = st.trim();
    if (!s) return;
    if (s[0] === ';' || s[0] === '\\') return;
    if (s[0] === ']') return 'exit';
    if (s[0] === '.') {
      const m = /^\.([A-Za-z_@`][A-Za-z0-9_@`]*)\s*(.*)$/.exec(s);
      vars.set(m[1], P());
      labelLines.set(m[1], curLine);
      s = m[2];
      if (!s || s[0] === ';' || s[0] === '\\') return;
    }
    // strip trailing comment (not inside a string)
    let q = false, cut = s.length;
    for (let i = 0; i < s.length; i++) { if (s[i] === '"') q = !q; if (!q && (s[i] === ';' || s[i] === '\\')) { cut = i; break; } }
    s = s.slice(0, cut).trim();
    if (s.startsWith('FN')) { evalExpr(s); return; } // a macro: its body assembles at P%
    const mm = /^([A-Z]+)\s*(.*)$/.exec(s);
    if (!mm) throw new Error(`bad assembler statement "${s}"`);
    if (directive(mm[1], mm[2]) || instruction(mm[1], mm[2])) return;
    throw new Error(`unknown mnemonic ${mm[1]}`);
  }

  // ---- FN calls: D2's own DEF FN bodies are run, not transcribed ----------------------------------------------------
  const defs = new Map(); // name -> { index of the DEF statement, parameter names }
  function invokeFN(name, values) {
    const def = defs.get(name);
    if (!def) throw new Error(`No such FN/PROC ${name}`);
    if (def.params.length !== values.length) throw new Error(`FN${name}: wrong number of arguments`);
    const saved = def.params.map((p) => [p, vars.has(p), vars.get(p)]);
    def.params.forEach((p, k) => vars.set(p, values[k]));
    const ctx = { i, mode, loops: loops.length, line: curLine, pending };
    i = def.index + 1; mode = 'basic'; pending = null;
    const v = runFrom(true);
    ({ i, mode } = ctx); pending = ctx.pending; curLine = ctx.line;
    loops.length = ctx.loops;
    for (const [p, had, old] of saved) if (had) vars.set(p, old); else vars.delete(p);
    return v;
  }

  // ---- BASIC ---------------------------------------------------------------------------------------------------------
  const splitStatements = (t) => { // split a line at ':' outside strings
    const out = []; let q = false, cur = '';
    for (const ch of t) { if (ch === '"') q = !q; if (ch === ':' && !q) { out.push(cur); cur = ''; } else cur += ch; }
    out.push(cur);
    return out;
  };
  const stmts = [];
  lines.forEach((l) => {
    const t = l.text.trim();
    if (t.startsWith('DEF')) {
      const m = /^DEF\s*(FN|PROC)([A-Za-z_][A-Za-z0-9_]*)\s*(?:\((.*)\))?/.exec(t);
      defs.set(m[2], { index: stmts.length, params: m[3] ? m[3].split(',').map((x) => x.trim()) : [] });
      stmts.push({ line: l.num, text: 'DEF' });
      return;
    }
    if (/^(REM|\*|ON ERROR)/.test(t)) { stmts.push({ line: l.num, text: 'REM' }); return; }
    for (const part of splitStatements(l.text)) stmts.push({ line: l.num, text: part });
  });
  const skipLine = (line) => { while (i < stmts.length && stmts[i].line === line) i++; };
  const caseSkip = (toEnd) => { // from i, find the matching WHEN/OTHERWISE/ENDCASE; returns the statement found
    let depth = 0;
    for (; i < stmts.length; i++) {
      const t = stmts[i].text.trim();
      if (/^CASE\b/.test(t)) depth++;
      else if (t.startsWith('ENDCASE')) { if (depth === 0) { i++; return 'ENDCASE'; } depth--; }
      else if (depth === 0 && !toEnd && (t.startsWith('WHEN') || t.startsWith('OTHERWISE'))) { i++; return t; }
    }
    throw new Error('missing ENDCASE');
  };

  const newPass = () => { pass++; mem.clear(); lineOf.clear(); rndRanges.length = 0; swiUses.length = 0; };
  let mode = 'basic';
  const loops = [];
  let i = 0;
  let pending = null; // the statement after THEN, run before the rest of its line
  function runFrom(inFN = false) {
    while (i < stmts.length) {
      let line, s;
      if (pending !== null) { s = pending; line = curLine; pending = null; }
      else { ({ line } = stmts[i]); s = stmts[i].text.trim(); i++; }
      curLine = line;
      if (mode === 'asm') {
        if (s.startsWith(']')) { mode = 'basic'; s = s.slice(1).trim(); if (!s) continue; }
        else {
          // a ';' comment swallows the rest of the line, including what looked like further statements
          if (/^(\.[A-Za-z0-9_@`]+\s*)?[;\\]/.test(s) || /^[A-Z]+[^"]*;/.test(s)) {
            const r = asmStatement(s);
            skipLine(line);
            if (r === 'exit') mode = 'basic';
            continue;
          }
          if (asmStatement(s) === 'exit') mode = 'basic';
          continue;
        }
      }
      // BASIC statement
      if (!s || s.startsWith('REM')) { if (s) skipLine(line); continue; }
      if (s === 'DEF') { if (inFN) throw new Error('ran into a DEF inside a function'); throw new Stop('reached DEF'); }
      if (s.startsWith('=')) { if (!inFN) throw new Error('= outside a function'); return evalExpr(s.slice(1)); }
      if (s.startsWith('[')) { mode = 'asm'; const rest = s.slice(1).trim(); if (rest && asmStatement(rest) === 'exit') mode = 'basic'; continue; }
      if (s.startsWith('END') && !s.startsWith('ENDCASE')) throw new Stop('END');
      if (s.startsWith('OSCLI')) { notes.push(`OSCLI at line ${line}: code ends at P%`); throw new Stop('SAVE'); }
      if (/^ERROR\b/.test(s)) throw new Error(`ERROR statement: ${s}`);
      if (/^(SYS|MODE|VOICES|STEREO|ON |\*)/.test(s)) continue;
      let m = /^CASE\s+(.*?)\s+OF$/.exec(s);
      if (m) {
        const v = evalExpr(m[1]);
        for (;;) {
          const t = caseSkip(false);
          if (t === 'ENDCASE' || t.startsWith('OTHERWISE')) break;
          const vals = splitTop(t.slice(4)).filter((x) => x !== '').map(evalExpr);
          if (vals.some((x) => x === v)) break;
        }
        continue;
      }
      if (s.startsWith('WHEN') || s.startsWith('OTHERWISE')) { caseSkip(true); continue; } // end of the chosen branch
      if (s.startsWith('ENDCASE')) continue;
      m = /^DIM\s+(.*)$/.exec(s);
      if (m) {
        for (const d of splitTop(m[1])) {
          const dm = /^([A-Za-z_][A-Za-z0-9_]*%?)\s+(.*)$/.exec(d);
          const size = toInt(evalExpr(dm[2]));
          if (dm[1] === 'code' && opts.codeAddress !== undefined) { vars.set('code', opts.codeAddress); continue; }
          vars.set(dm[1], heap); heap = (heap + size + 1 + 0xfff) & ~0xfff;
        }
        continue;
      }
      m = /^FOR\s+([A-Za-z_][A-Za-z0-9_]*%?)\s*=\s*(.*?)\s+TO\s+(.*?)(?:\s+STEP\s+(.*))?$/.exec(s);
      if (m) {
        vars.set(m[1], evalExpr(m[2]));
        loops.push({ v: m[1], end: evalExpr(m[3]), step: m[4] ? evalExpr(m[4]) : 1, resume: i });
        if (m[1] === 'OPT') newPass();
        continue;
      }
      m = /^NEXT\s*([A-Za-z_][A-Za-z0-9_]*%?)?$/.exec(s);
      if (m) {
        const L = loops[loops.length - 1];
        if (m[1] && L.v !== m[1]) throw new Error(`NEXT ${m[1]} does not match FOR ${L.v} (line ${line})`);
        const nv = vars.get(L.v) + L.step;
        vars.set(L.v, nv);
        if (L.step >= 0 ? nv <= L.end : nv >= L.end) { i = L.resume; if (L.v === 'OPT') newPass(); } else loops.pop();
        continue;
      }
      m = /^IF\s+(.*?)\s+THEN\s+(.*)$/.exec(s);
      if (m) {
        // the THEN part continues over the next ':' statements of the same line
        if (!evalExpr(m[1])) { skipLine(line); continue; }
        pending = m[2];
        continue;
      }
      m = /^([A-Za-z_@`][A-Za-z0-9_@`]*[%$]?)\s*=\s*(.*)$/.exec(s);
      if (m) { vars.set(m[1], evalExpr(m[2])); continue; }
      if (s.startsWith('FN')) { evalExpr(s); continue; }
      throw new Error(`unsupported BASIC statement "${s}"`);
    }
    if (inFN) throw new Error('function ran off the end of the program');
    return undefined;
  }
  const passStart = [];
  try {
    runFrom();
  } catch (e) {
    if (!(e instanceof Stop)) { e.message = `D2 line ${curLine}: ${e.message}`; throw e; }
  }
  void passStart; void pass; void undefinedSeen;
  const code = toInt(vars.get('code')) >>> 0;
  const end = toInt(vars.get('P%')) >>> 0;
  const bytes = Buffer.alloc(end - code);
  const lineAt = new Int32Array(end - code);
  const written = new Uint8Array(end - code); // 0: never written on the last pass (alignment padding)
  for (let a = code; a < end; a++) { bytes[a - code] = mem.get(a) ?? 0; lineAt[a - code] = lineOf.get(a) ?? 0; written[a - code] = mem.has(a) ? 1 : 0; }
  const labels = {};
  for (const [k, v] of vars) if (typeof v === 'number' && v >= code && v <= end && Number.isInteger(v)) labels[k] = v - code;
  return {
    code, bytes, lineAt, written, passes: pass,
    rndRanges: rndRanges.filter((r) => r[0] >= code).map(([a, b, l]) => [a - code, b - code, l]),
    swiUses: swiUses.filter((u) => u.addr >= code).map((u) => ({ ...u, offset: u.addr - code })),
    labels, labelLines: Object.fromEntries([...labelLines].filter(([k]) => k in labels)), notes, vars,
  };
}

// SWI decoding tables of RISC OS relocatable modules: { name: number } (without the X bit)
export function moduleSwis(mod) {
  const chunk = mod.readUInt32LE(0x1c);
  const tab = mod.readUInt32LE(0x24);
  if (!chunk || !tab) return {};
  const str = (o) => { let e = o; while (mod[e]) e++; return [mod.toString('latin1', o, e), e + 1]; };
  let [prefix, p] = str(tab);
  const out = {};
  for (let n = 0; mod[p]; n++) { const [name, q] = str(p); out[`${prefix}_${name}`] = chunk + n; p = q; }
  return out;
}
