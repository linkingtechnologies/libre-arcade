// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Minimal zip member reader for the M1 tools (stored and deflated members only, which is all the Asylum archives use).
// Reads the archive only.

import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

export function openZip(path) {
  const buf = readFileSync(path);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error(`${path}: no end-of-central-directory record`);
  const members = new Map();
  let p = buf.readUInt32LE(eocd + 16);
  for (let n = buf.readUInt16LE(eocd + 10); n > 0; n--) {
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const lho = buf.readUInt32LE(p + 42);
    const name = buf.toString('latin1', p + 46, p + 46 + nlen);
    members.set(name, { method, csize, usize, lho });
    p += 46 + nlen + xlen + clen;
  }
  return {
    names: () => [...members.keys()],
    read(name) {
      const m = members.get(name);
      if (!m) throw new Error(`${path}: no member ${name}`);
      const start = m.lho + 30 + buf.readUInt16LE(m.lho + 26) + buf.readUInt16LE(m.lho + 28);
      const raw = buf.subarray(start, start + m.csize);
      const data = m.method === 0 ? Buffer.from(raw) : inflateRawSync(raw);
      if (data.length !== m.usize) throw new Error(`${name}: size mismatch`);
      return data;
    },
  };
}
