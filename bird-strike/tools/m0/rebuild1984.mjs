// SPDX-License-Identifier: GPL-3.0-or-later
// Rebuild the 1984 disc program from Original/ alone, then compare it with the 2021 Build/.
// !BOOT: *L.X, *L.G, load and run the BASIC program S (which assembles and patches), *L.HSTRS.
import fs from 'node:fs';
import path from 'node:path';
import { Assembler, statements, evaluate } from './asm.mjs';

let repo;
const orig = n => fs.readFileSync(path.join(repo, 'Original', n));

/** Run one of the three BASIC assembler programs on a memory image. */
export function runBasicAsm(name, mem, sourceName = name) {
  const lines = orig(`$.${name}.bas`).toString('latin1').split(/\r\n|\r|\n/).map(l => l.replace(/^\s*\d+\s?/, ''));
  const defStart = lines.findIndex(l => /^\s*DEFPROCI/.test(l));
  const main = lines.slice(0, defStart), def = lines.slice(defStart + 1);
  const a = new Assembler(mem);
  a.scopeCounter = 0;
  const look = a.lookup([]);
  let himem = null;
  const basic = src => { // PROCI: plain BASIC assignments and pokes
    for (const st of statements(src)) {
      if (st === 'ENDPROC') return false;
      let m;
      if ((m = /^FOR\s*A%=(&[0-9A-F]+|[0-9]+)TO(&[0-9A-F]+|[0-9]+)(?:STEP([0-9]+))?$/.exec(st))) { pendingFor = { from: evaluate(m[1], look), to: evaluate(m[2], look), step: +(m[3] || 1), body: [] }; continue; }
      if (pendingFor) { if (st === 'NEXT') { const f = pendingFor; pendingFor = null; for (let A = f.from; A <= f.to; A += f.step) { a.globals.set('A%', A); f.body.forEach(poke); } } else pendingFor.body.push(st); continue; }
      if (/^[!?]|^A%[!?]/.test(st)) { poke(st); continue; }
      if ((m = /^([A-Za-z][A-Za-z0-9]*%?)=(.+)$/.exec(st))) a.globals.set(m[1], evaluate(m[2], look));
    }
    return true;
  };
  let pendingFor = null;
  const poke = st => {
    const m = /^(A%)?([!?])(.+?)=(.+)$/.exec(st);
    if (!m) throw new Error(`poke? ${st}`);
    const [, base, kind, addrExpr, valueExpr] = m;
    let at = evaluate(addrExpr, look);
    if (base) at += a.globals.get('A%');
    const v = evaluate(valueExpr, look);
    for (let i = 0; i < (kind === '!' ? 4 : 1); i++) mem[(at + i) & 0xffff] = (v >>> (8 * i)) & 0xff;
  };
  for (const l of def) if (!basic(l)) break;
  mem.set([0x13, 0x2d, 0, 0], 0x75); // !pls, set by PROCI of the older programs and still in zero page when S is assembled
  for (const pass of [1, 2]) {
    a.pass = pass; a.forward ??= new Set(); a.scopeCounter = 0; a.pc = 0;
    let asm = false;
    for (const line of main) {
      let rest = line;
      while (rest.length) {
        if (!asm) {
          const open = rest.indexOf('[');
          const head = open < 0 ? rest : rest.slice(0, open);
          for (const st of statements(head, true)) {
            let m;
            if ((m = /^HIMEM=(.+)$/.exec(st))) himem = evaluate(m[1], look);
            else if ((m = /^FORZ=.*P%=(.+)$/.exec(st)) || (m = /^P%=(.+)$/.exec(st))) a.pc = /^HIMEM$/.test(m[1]) ? himem : evaluate(m[1], look);
          }
          if (open < 0) break;
          rest = rest.slice(open + 1); asm = true;
        } else {
          const close = rest.indexOf(']');
          const body = close < 0 ? rest : rest.slice(0, close);
          for (const st of statements(body, true)) {
            try { a.statement(st, sourceName, []); } catch (e) { throw new Error(`${name}: ${line}\n  ${st}\n  ${e.message}`); }
          }
          if (close < 0) break;
          rest = rest.slice(close + 1); asm = false;
        }
      }
    }
  }
  // Pokes written after NEXT: they patch the loaded G code to call routines of S / PIGSRCE.
  const after = main.join('\n').split(/NEXT:M%=&FFFF0000:/)[1] ?? '';
  const patches = [];
  for (const m of after.replace(/\n/g, ':').matchAll(/([!?])&([0-9A-F]+)=([^:]+)/g)) {
    const at = parseInt(m[2], 16), expr = m[3].trim();
    const mm = /^!&[0-9A-F]+\s*AND\s*(M%|&[0-9A-F]+)\s*OR\s*([A-Za-z]+[0-9]?)$/.exec(expr);
    const before = [...mem.slice(at, at + 4)];
    if (mm) { const v = a.globals.get(mm[2]); mem[at] = v & 0xff; mem[at + 1] = v >> 8; a.owner[at] = a.owner[at + 1] = sourceName + ' patch'; }
    else { mem[at] = evaluate(expr, look); a.owner[at] = sourceName + ' patch'; }
    patches.push({ at, before, after: [...mem.slice(at, at + 4)], expr });
  }
  return { a, patches };
}

export function image1984(repository) {
  repo = repository;
  const mem = new Uint8Array(65536);
  const owner = new Array(65536).fill(null);
  const load = (file, at) => { const b = orig(file); mem.set(b, at); owner.fill(file, at, at + b.length); return { at, end: at + b.length }; };
  const loaded = { X: load('$.X', 0x1900), G: load('$.G', 0x21ee) };
  const { a, patches } = runBasicAsm('S', mem);
  for (let i = 0; i < 65536; i++) if (a.owner[i]) owner[i] = a.owner[i];
  loaded.HSTRS = load('$.HSTRS', 0x15c0);
  return { mem, owner, a, patches, loaded };
}
