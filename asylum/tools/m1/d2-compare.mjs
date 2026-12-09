// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M1 evidence tool: assembles each D2 source in the author's archive (asylumsrc.zip) with d2-asm.mjs and compares the
// result, byte for byte, with the object code (GameCode) shipped next to it.
//
//   node tools/m1/d2-compare.mjs <asylumsrc.zip> <out-dir>
//
// Two values cannot come from D2 itself and are taken from the GameCode being compared, each with a consistency check:
//  - the address BASIC's DIM gave the code buffer (it shows in the one word that stores an absolute address);
//  - the numbers of operating-system SWIs called by name (only the game's own modules carry SWI name tables).
// Every other byte must come out of D2. Differences are classified, never hidden:
//   pad     bytes BASIC skipped while aligning (they keep whatever memory held, so any value is possible)
//   rnd     bytes D2 fills with RND at assembly time (the GameCode values are recorded: they are the game's data)
//   float   SIN/COS tables that differ by 1 in the last place (BASIC V 5-byte floats against IEEE doubles)
//   other   anything else, listed with the D2 line

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { openZip } from './zip.mjs';
import { detokenize } from '../m0/bbc-detokenize.mjs';
import { isHammered, unhammer } from '../m0/hammer.mjs';
import { assembleD2, moduleSwis } from './d2-asm.mjs';

const [zipPath, outDir] = process.argv.slice(2);
if (!zipPath || !outDir) { console.error('usage: d2-compare.mjs <asylumsrc.zip> <out-dir>'); process.exit(2); }
const zip = openZip(zipPath);
const R = 'AsylumSrc/';

// exact: D2 and GameCode were built together, so the bytes must agree in place; the OS SWI numbers come from these.
// structural: different builds; the words are aligned with a diff first, and every difference is listed with its D2 line.
const PAIRS = [
  { id: 'hamdemo', mode: 'exact', d2: 'Asylum/HamDemo/Sources/D2', gc: 'Asylum/HamDemo/!Asylum/Code/GAMECODE', mods: 'Asylum/HamDemo/!Asylum/Modules/' },
  { id: 'hamdemo-src-vs-hamasylum', mode: 'structural', d2: 'Asylum/HamDemo/Sources/D2', gc: 'Asylum/HamAsylum/!Asylum/Code/GAMECODE', mods: 'Asylum/HamAsylum/!Asylum/Modules/' },
  { id: 'final-src-vs-hamasylum', mode: 'structural', d2: 'Asylum/Asylum/!Asylum/Sources/D2', gc: 'Asylum/HamAsylum/!Asylum/Code/GAMECODE', mods: 'Asylum/HamAsylum/!Asylum/Modules/' },
  // the final D2 with the three edits of d2-shipped-patch.json, against the shipped code: a reconstruction check
  { id: 'final-src-patched-vs-hamasylum', mode: 'exact', patch: 'd2-shipped-patch.json', d2: 'Asylum/Asylum/!Asylum/Sources/D2', gc: 'Asylum/HamAsylum/!Asylum/Code/GAMECODE', mods: 'Asylum/HamAsylum/!Asylum/Modules/' },
  { id: 'newdemo', mode: 'structural', d2: 'Asylum/NewDemo/Sources/D2', gc: 'Asylum/NewDemo/!AsylumDem/Code/GameCode', mods: 'Asylum/NewDemo/!AsylumDem/Modules/' },
  { id: 'asylumii', mode: 'exact', d2: 'AsylumII/AsylumII/!AsylumII/Sources/D2', gc: 'AsylumII/AsylumII/!AsylumII/Code/GameCode', mods: 'AsylumII/AsylumII/!AsylumII/Modules/' },
];

const hex = (v, n = 8) => (v >>> 0).toString(16).padStart(n, '0');
const isSWI = (w) => ((w >>> 24) & 15) === 15;
const has = (name) => zip.names().includes(R + name);

function loadGameCode(name) {
  let g = zip.read(R + name);
  const hammered = isHammered(g);
  if (hammered) g = unhammer(g).data;
  return { g, hammered };
}

function moduleTable(dir) {
  const swis = {};
  const read = [];
  for (const n of zip.names()) {
    if (!n.startsWith(R + dir) || n.endsWith('/')) continue;
    const t = moduleSwis(zip.read(n));
    if (Object.keys(t).length) read.push(n.slice(R.length));
    Object.assign(swis, t);
  }
  return { swis, read };
}

const knownOsSwis = {}; // filled by the exact pairs, checked for agreement between them
const osConflicts = [];

// applies a patch file to the detokenized text (in memory); every edit must find the text it expects
function applyPatch(text, patchName) {
  const patch = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), patchName), 'utf8'));
  const lines = text.split('\n');
  for (const e of patch.edits) {
    const k = lines.findIndex((l) => { const m = /^\s*(\d+) ?(.*)$/.exec(l); return m && +m[1] === e.line; });
    const m = k >= 0 && /^\s*(\d+) ?(.*)$/.exec(lines[k]);
    if (!m || m[2].trim() !== e.expect) throw new Error(`patch ${patchName}: line ${e.line} is not "${e.expect}"`);
    lines.splice(k, 1, ...e.replace.map((r) => r.replace(/^(\d+) /, (_, n) => n.padStart(5) + ' ')));
  }
  return lines.join('\n');
}

function comparePair(p) {
  if (p.mode === 'structural') return structuralPair(p);
  let text = detokenize(zip.read(R + p.d2), true);
  if (p.patch) text = applyPatch(text, p.patch);
  const src = new Map(text.split('\n').filter(Boolean).map((l) => { const m = /^\s*(\d+) ?(.*)$/.exec(l); return [+m[1], m[2]]; }));
  const { g, hammered } = loadGameCode(p.gc);
  const looksArm = g.length >= 8 && ((g.readUInt32LE(0) >>> 28) === 14);
  const { swis: modSwis, read: modsRead } = moduleTable(p.mods);
  const out = { id: p.id, mode: 'exact', patch: p.patch ?? null, d2: p.d2, gamecode: p.gc, gamecodeHammered: hammered, gamecodeBytes: g.length, modulesWithSwiTables: modsRead };
  if (!looksArm) { out.result = 'GameCode is not ARM code (first word is not an unconditional instruction); not compared'; return out; }

  // 1. provisional assembly, to find the code address and the OS SWI numbers
  let r = assembleD2(text, { swis: modSwis, codeAddress: 0x00100000 });
  const deltas = new Map();
  for (let k = 0; k + 4 <= Math.min(r.bytes.length, g.length); k += 4) {
    const a = r.bytes.readUInt32LE(k), b = g.readUInt32LE(k);
    if (a !== b && a >= 0x00100000 && a < 0x00100000 + r.bytes.length) {
      const d = (a - b) | 0; deltas.set(d, (deltas.get(d) ?? 0) + 1);
    }
  }
  const best = [...deltas].sort((x, y) => y[1] - x[1])[0];
  const codeAddress = best ? (0x00100000 - best[0]) >>> 0 : 0x00100000;
  out.codeAddress = { value: '0x' + hex(codeAddress), evidence: best ? `${best[1]} absolute-address word(s) agree` : 'no absolute-address word found; base irrelevant' };

  const inferred = {}; const conflicts = [];
  for (const u of r.swiUses) {
    if (u.num !== null || u.offset + 4 > g.length) continue;
    const w = g.readUInt32LE(u.offset);
    if (!isSWI(w) || (w >>> 28) !== u.cond) { conflicts.push({ name: u.name, line: u.line, gamecode: hex(w) }); continue; }
    const x = u.name.startsWith('X');
    const n = (w & 0xffffff) & ~(x ? 0x20000 : 0);
    const base = x ? u.name.slice(1) : u.name;
    if (x !== Boolean(w & 0x20000)) { conflicts.push({ name: u.name, line: u.line, gamecode: hex(w), why: 'X bit' }); continue; }
    (inferred[base] ??= new Set()).add(n);
  }
  const osSwis = {};
  for (const [k, v] of Object.entries(inferred)) {
    if (v.size === 1) osSwis[k] = [...v][0];
    else conflicts.push({ name: k, numbers: [...v].map((n) => '0x' + hex(n, 5)) });
  }
  const byNumber = new Map();
  for (const [k, v] of Object.entries({ ...modSwis, ...osSwis })) { if (byNumber.has(v) && byNumber.get(v) !== k) conflicts.push({ number: '0x' + hex(v, 5), names: [byNumber.get(v), k] }); byNumber.set(v, k); }
  for (const [k, v] of Object.entries(osSwis)) {
    if (k in knownOsSwis && knownOsSwis[k] !== v) osConflicts.push({ name: k, numbers: [knownOsSwis[k], v], pair: p.id });
    knownOsSwis[k] = v;
  }
  out.swisInferredFromGameCode = Object.fromEntries(Object.entries(osSwis).sort().map(([k, v]) => [k, '0x' + hex(v, 5)]));
  out.swiConflicts = conflicts;

  // 2. final assembly
  r = assembleD2(text, { swis: { ...modSwis, ...osSwis }, codeAddress });
  out.assembledBytes = r.bytes.length;
  out.lengthMatches = r.bytes.length === g.length;
  out.passes = r.passes;

  const rndAt = new Set();
  for (const [a, b] of r.rndRanges) for (let k = a; k < b; k++) rndAt.add(k);
  const n = Math.min(r.bytes.length, g.length);
  const pad = []; const rnd = []; const floatDiffs = []; const other = [];
  let firstOtherByte = -1;
  for (let k = 0; k < n; k++) {
    if (r.bytes[k] === g[k] && r.written[k]) continue;
    if (!r.written[k]) { pad.push({ offset: k, gamecode: g[k] }); continue; }
    if (rndAt.has(k)) { rnd.push({ offset: k, line: r.lineAt[k], gamecode: g[k] }); continue; }
    const w = k & ~3;
    const line = r.lineAt[k];
    const a = r.bytes.readUInt32LE(w), b = g.readUInt32LE(w);
    if (/SIN|COS/.test(src.get(line) ?? '') && Math.abs((a | 0) - (b | 0)) === 1) {
      if (!floatDiffs.some((f) => f.offset === w)) floatDiffs.push({ offset: w, line, d2: a | 0, gamecode: b | 0 });
      continue;
    }
    if (!other.some((o) => o.offset === w)) {
      if (firstOtherByte < 0) firstOtherByte = k;
      other.push({ offset: w, line, source: (src.get(line) ?? '').trim(), d2: hex(a), gamecode: hex(b) });
    }
  }
  out.compared = n;
  out.identicalBytes = n - pad.length - rnd.length - floatDiffs.length * 4 - other.length * 4;
  out.pad = { count: pad.length, nonZero: pad.filter((x) => x.gamecode).length };
  out.rnd = { differingBytes: rnd.length, lines: [...new Set(rnd.map((x) => x.line))],
    // every byte D2 fills with RND, as shipped (D2 cannot reproduce them): the game's own data
    shipped: r.rndRanges.map(([s, , line]) => ({ offset: '0x' + hex(s, 5), line, byte: g[s] })) };
  out.floatPrecision = floatDiffs.map((f) => ({ ...f, offset: '0x' + hex(f.offset, 5) }));
  out.otherDifferences = other.length;
  out.otherSample = other.slice(0, 60).map((o) => ({ ...o, offset: '0x' + hex(o.offset, 5) }));
  if (other.length) out.firstOtherDifference = { offset: '0x' + hex(firstOtherByte, 5), line: r.lineAt[firstOtherByte] };
  out.result = other.length === 0 && out.lengthMatches
    ? 'IDENTICAL apart from classified bytes'
    : `${other.length} unexplained word(s)${out.lengthMatches ? '' : `; length ${r.bytes.length} against ${g.length}`}`;
  return { summary: out, labels: r.labels };
}

// ---- structural comparison ---------------------------------------------------------------------------------------------
// A word whose value depends on where things are (branch offsets, PC-relative loads, ADR) is compared without its offset
// while aligning; afterwards the offset is checked through the alignment (does the target land on the matching word?).
const kind = (w) => {
  if (((w >>> 25) & 7) === 5) return 'branch';
  if (((w >>> 26) & 3) === 1 && !((w >>> 25) & 1) && ((w >>> 16) & 15) === 15) return 'pcload';
  if (((w >>> 26) & 3) === 0 && ((w >>> 25) & 1) && ((w >>> 16) & 15) === 15 && [2, 4].includes((w >>> 21) & 15)) return 'adr';
  return 'plain';
};
const norm = (w) => {
  switch (kind(w)) {
    case 'branch': return (w & 0xff000000) >>> 0;
    case 'pcload': return (w & 0xff7ff000) >>> 0;
    case 'adr': return (w & 0xfe1ff000) >>> 0;
    default: return w >>> 0;
  }
};
// Myers' O(ND) diff; returns the matched index pairs
function myers(A, B) {
  const N = A.length, M = B.length, max = N + M, off = max;
  const V = new Int32Array(2 * max + 2);
  const trace = [];
  for (let d = 0; d <= max; d++) {
    trace.push(V.slice(off - d - 1, off + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = (k === -d || (k !== d && V[off + k - 1] < V[off + k + 1])) ? V[off + k + 1] : V[off + k - 1] + 1;
      let y = x - k;
      while (x < N && y < M && A[x] === B[y]) { x++; y++; }
      V[off + k] = x;
      if (x >= N && y >= M) {
        const pairs = [];
        let cx = N, cy = M;
        for (let dd = d; dd > 0; dd--) {
          const Vp = trace[dd]; const at = (kk) => Vp[kk + dd + 1];
          const kk = cx - cy;
          const prevK = (kk === -dd || (kk !== dd && at(kk - 1) < at(kk + 1))) ? kk + 1 : kk - 1;
          const px = at(prevK), py = px - prevK;
          while (cx > px && cy > py) { cx--; cy--; pairs.push([cx, cy]); }
          cx = px; cy = py;
        }
        while (cx > 0 && cy > 0) { cx--; cy--; pairs.push([cx, cy]); }
        return { d, pairs: pairs.reverse() };
      }
    }
  }
  throw new Error('diff failed');
}

function structuralPair(p) {
  const text = detokenize(zip.read(R + p.d2), true);
  const src = new Map(text.split('\n').filter(Boolean).map((l) => { const m = /^\s*(\d+) ?(.*)$/.exec(l); return [+m[1], m[2]]; }));
  const { g, hammered } = loadGameCode(p.gc);
  const { swis: modSwis, read: modsRead } = moduleTable(p.mods);
  const r = assembleD2(text, { swis: { ...modSwis, ...knownOsSwis }, codeAddress: 0x00100000 });
  const out = { id: p.id, mode: 'structural', d2: p.d2, gamecode: p.gc, gamecodeHammered: hammered, gamecodeBytes: g.length,
    assembledBytes: r.bytes.length, modulesWithSwiTables: modsRead };
  const words = (b) => Array.from({ length: b.length >> 2 }, (_, k) => b.readUInt32LE(4 * k));
  const Aw = words(r.bytes), Bw = words(g);
  const { d, pairs } = myers(Aw.map(norm), Bw.map(norm));
  const aToB = new Int32Array(Aw.length).fill(-1);
  for (const [a, b] of pairs) aToB[a] = b;
  // offsets checked through the alignment
  let offsetOk = 0; const offsetBad = [];
  const rndWords = new Set(); for (const [a, b] of r.rndRanges) for (let k = a & ~3; k < b; k += 4) rndWords.add(k >> 2);
  let rawDiff = 0; const rawSample = [];
  for (const [a, b] of pairs) {
    const wa = Aw[a], wb = Bw[b];
    const k = kind(wa);
    if (k === 'branch') {
      const ta = a + 2 + ((wa << 8) >> 8), tb = b + 2 + ((wb << 8) >> 8);
      if (ta >= 0 && ta < Aw.length && aToB[ta] === tb) offsetOk++; else offsetBad.push({ a: '0x' + hex(4 * a, 5), line: r.lineAt[4 * a], source: (src.get(r.lineAt[4 * a]) ?? '').trim() });
    } else if (k === 'pcload' || k === 'adr') {
      const sa = k === 'adr' ? ((wa >>> 21) & 15) === 4 ? 1 : -1 : (wa >>> 23) & 1 ? 1 : -1;
      const sb = k === 'adr' ? ((wb >>> 21) & 15) === 4 ? 1 : -1 : (wb >>> 23) & 1 ? 1 : -1;
      const imm = (w) => k === 'adr' ? (((w & 0xff) >>> ((w >>> 7) & 30)) | ((w & 0xff) << (32 - ((w >>> 7) & 30)))) >>> 0 : w & 0xfff;
      const ta = 4 * a + 8 + sa * imm(wa), tb = 4 * b + 8 + sb * imm(wb);
      const ok = (ta & 3) === (tb & 3) && aToB[ta >> 2] === (tb >> 2);
      if (ok) offsetOk++; else offsetBad.push({ a: '0x' + hex(4 * a, 5), line: r.lineAt[4 * a], source: (src.get(r.lineAt[4 * a]) ?? '').trim() });
    } else if (wa !== wb && !rndWords.has(a)) {
      rawDiff++;
      if (rawSample.length < 30) rawSample.push({ a: '0x' + hex(4 * a, 5), line: r.lineAt[4 * a], source: (src.get(r.lineAt[4 * a]) ?? '').trim(), d2: hex(wa), gamecode: hex(wb) });
    }
  }
  // hunks: runs of D2 words with no partner, and GameCode words with no partner
  const bMatched = new Uint8Array(Bw.length); for (const [, b] of pairs) bMatched[b] = 1;
  const hunks = [];
  let ia = 0, ib = 0;
  const pi = [...pairs, [Aw.length, Bw.length]];
  for (const [a, b] of pi) {
    if (a > ia || b > ib) {
      const lines = [...new Set(Array.from({ length: a - ia }, (_, k) => r.lineAt[4 * (ia + k)]))].filter(Boolean);
      // classify a same-length hunk byte by byte, as in the exact comparison
      let cls = 'code';
      if (a - ia === b - ib) {
        const why = new Set();
        for (let k = 0; k < a - ia; k++) {
          const wa = 4 * (ia + k), wb = 4 * (ib + k);
          const line = r.lineAt[wa] || r.lineAt[wa + 1] || r.lineAt[wa + 2] || r.lineAt[wa + 3];
          const s = src.get(line) ?? '';
          const A = r.bytes.readUInt32LE(wa) | 0, B = g.readUInt32LE(wb) | 0;
          let byteOk = true;
          for (let q = 0; q < 4; q++) if (r.written[wa + q] && r.bytes[wa + q] !== g[wb + q]) byteOk = false;
          if (byteOk) why.add('pad');
          else if (rndWords.has(ia + k)) why.add('rnd');
          else if (/SIN|COS/.test(s) && Math.abs(A - B) === 1) why.add('float');
          else if (/^\s*EQUD\s+[A-Za-z_]\w*\s*$/.test(s) && (A >>> 0) >= 0x00100000 && (A >>> 0) < 0x00100000 + r.bytes.length) why.add('absolute-address');
          else why.add('code');
        }
        cls = why.has('code') ? 'code' : [...why].join('+');
      }
      hunks.push({ class: cls, d2Words: a - ia, gamecodeWords: b - ib, d2Offset: '0x' + hex(4 * ia, 5), gamecodeOffset: '0x' + hex(4 * ib, 5),
        d2Lines: lines.length ? [lines[0], lines[lines.length - 1]] : [], d2Source: lines.slice(0, 12).map((l) => `${l} ${(src.get(l) ?? '').trim()}`),
        gamecode: Array.from({ length: Math.min(b - ib, 12) }, (_, k) => hex(Bw[ib + k])) });
    }
    ia = a + 1; ib = b + 1;
  }
  out.editDistanceWords = d;
  out.matchedWords = pairs.length;
  out.offsetsCheckedThroughAlignment = { ok: offsetOk, bad: offsetBad.length, badSample: offsetBad.slice(0, 20) };
  out.matchedButDifferentPlainWords = { count: rawDiff, sample: rawSample };
  // name the GameCode side of each code hunk: branch targets, through the alignment, as D2 labels
  const bToA = new Int32Array(Bw.length).fill(-1); for (const [a, b] of pairs) bToA[b] = a;
  const labelAt = new Map(); for (const [k, v] of Object.entries(r.labels)) if (!(v & 3)) (labelAt.get(v >> 2) ?? labelAt.set(v >> 2, []).get(v >> 2)).push(k);
  const condName = ['EQ', 'NE', 'CS', 'CC', 'MI', 'PL', 'VS', 'VC', 'HI', 'LS', 'GE', 'LT', 'GT', 'LE', '', 'NV'];
  for (const h of hunks) {
    if (h.class !== 'code') continue;
    const b0 = parseInt(h.gamecodeOffset, 16) >> 2;
    h.gamecodeDecoded = [];
    for (let k = 0; k < h.gamecodeWords && k < 12; k++) {
      const w = Bw[b0 + k];
      if (kind(w) === 'branch') {
        const tb = b0 + k + 2 + ((w << 8) >> 8);
        const ta = tb >= 0 && tb < Bw.length ? bToA[tb] : -1;
        h.gamecodeDecoded.push(`B${(w >>> 24) & 1 ? 'L' : ''}${condName[w >>> 28]} ${ta >= 0 ? (labelAt.get(ta)?.join('/') ?? `D2+0x${hex(4 * ta, 5)} (line ${r.lineAt[4 * ta]})`) : 'GameCode+0x' + hex(4 * tb, 5)}`);
      } else h.gamecodeDecoded.push(hex(w));
    }
  }
  out.hunkClasses = hunks.reduce((m, h) => ((m[h.class] = (m[h.class] ?? 0) + 1), m), {});
  out.codeHunks = hunks.filter((h) => h.class === 'code');
  out.hunks = hunks;
  out.result = `${out.codeHunks.length} code hunk(s) of ${hunks.length}: ${Aw.length - pairs.length} D2 word(s) and ${Bw.length - pairs.length} GameCode word(s) without a partner; ${rawDiff} aligned word(s) differ`;
  return { summary: out, labels: r.labels };
}

mkdirSync(outDir, { recursive: true });
const all = [];
for (const p of [...PAIRS.filter((x) => x.mode === 'exact'), ...PAIRS.filter((x) => x.mode !== 'exact')]) {
  if (!has(p.d2) || !has(p.gc)) { all.push({ id: p.id, result: 'member missing' }); continue; }
  const res = comparePair(p);
  const s = res.summary ?? res;
  all.push(s);
  if (res.labels) writeFileSync(join(outDir, `${p.id}.labels.json`), JSON.stringify(Object.fromEntries(Object.entries(res.labels).sort((a, b) => a[1] - b[1]).map(([k, v]) => [k, '0x' + hex(v, 5)])), null, 1) + '\n');
  console.log(`${p.id}: ${s.result}`);
}
all.push({ id: 'os-swi-agreement-between-exact-pairs', conflicts: osConflicts });
writeFileSync(join(outDir, 'd2-vs-gamecode.json'), JSON.stringify(all, null, 1) + '\n');
