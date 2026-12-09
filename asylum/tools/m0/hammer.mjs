#!/usr/bin/env node
// Archaeological tool (M0 only): decoder for the "Hmr" compression used by
// Andy Southgate's Blitz module (Blitz_HammerOp) for Asylum's game files.
// Transcribed from SDL Asylum 0.3.2 file.c swi_blitz_hammerop(), which is
// the only surviving decoder (the Blitz module itself is ARM machine code).
// Interpretation level: source transcription, validated by comparing decoded
// files against uncompressed copies of the same assets in asylumsrc.zip
// (see docs/m0/DATA-FORMAT-SPECIFICATION.md).
//
// Usage as a library: import { isHammered, unhammer } from './hammer.mjs'
// Usage as a CLI:     node hammer.mjs <file> [out]   (writes the decoded bytes)

import { readFileSync, writeFileSync } from 'node:fs';

export const isHammered = (b) => b.length >= 8 && b[0] === 0x48 && b[1] === 0x6d && b[2] === 0x72; // "Hmr"

export function unhammer(buf) {
  if (!isHammered(buf)) throw new Error('not a Hmr file');
  const fmt = buf[3];
  const len = buf.readUInt32LE(4); // decoded length as stored
  const a = [];
  let i = 8;
  const stats = { literal: 0, fill: 0, backward: 0, stride: 0, copy: 0 };
  while (i < buf.length) {
    const c = buf[i++];
    if (c === 0xff) break; // end flag
    if (c < 0x10) { // fill: run of one byte
      const n = c === 15 ? 256 : c + 2; const d = buf[i++];
      for (let k = 0; k < n; k++) a.push(d);
      stats.fill++;
    } else if (c < 0x20) { // literal bytes
      const n = (c & 0xf) + 1;
      for (let k = 0; k < n; k++) a.push(buf[i++]);
      stats.literal++;
    } else if (c < 0x40) { // copy earlier bytes, walking backwards
      const d = buf[i++]; let P = a.length - 1 - ((c & 3) << 8) - d;
      if (P < 0) throw new Error('type-3 reference before start');
      const n = ((c & 0x1c) >> 2) + 2;
      for (let k = 0; k < n; k++) a.push(a[P--]);
      stats.backward++;
    } else if (c < 0x80) { // copy earlier bytes with a stride of D/4
      const d = buf[i++];
      const D = 1 << ((((c & 4) ? ((c & 6) + 2) : (c & 6))) >> 1);
      const P = a.length - 1 - ((c & 1) << 8) - d;
      if (P < 0) throw new Error('type-4 reference before start');
      const n = ((c & 0x38) >> 3) + 2;
      for (let k = 0; k < n; k++) a.push(a[P + Math.trunc((k * D) / 4)]);
      stats.stride++;
    } else { // plain LZ copy
      const d = buf[i++]; let P = a.length - 1 - ((c & 7) << 8) - d;
      if (P < 0) throw new Error('type-5 reference before start');
      const n = ((c & 0x78) >> 3) + 2;
      for (let k = 0; k < n; k++) a.push(a[P++]);
      stats.copy++;
    }
  }
  let out;
  if (fmt !== 0) { // word-interleaved: byte i of the result is plane (i%4), index i>>2
    const wlen = (len + 3) >> 2;
    out = Buffer.alloc(a.length);
    for (let k = 0; k < a.length; k++) out[k] = a[(k % 4) * wlen + (k >> 2)] ?? 0;
  } else out = Buffer.from(a);
  return { data: out, fmt, storedLength: len, decodedLength: a.length, consumed: i, trailing: buf.length - i, stats };
}

if (process.argv[1] && process.argv[1].endsWith('hammer.mjs')) {
  const [file, outFile] = process.argv.slice(2);
  if (!file) { console.error('usage: hammer.mjs <file> [out]'); process.exit(2); }
  const r = unhammer(readFileSync(file));
  console.log(JSON.stringify({ fmt: r.fmt, storedLength: r.storedLength, decodedLength: r.decodedLength, consumed: r.consumed, trailing: r.trailing, stats: r.stats }));
  if (outFile) writeFileSync(outFile, r.data);
}
