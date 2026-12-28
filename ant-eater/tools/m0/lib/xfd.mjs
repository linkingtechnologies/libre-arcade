// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Atari DOS 2 reader for a raw 90K single density image (XFD): 720 sectors of 128 bytes.

export function readDisk(d) {
  if (d.length !== 92160) throw new Error('not a 90K XFD image');
  const sec = (n) => d.subarray((n - 1) * 128, n * 128);
  const files = [], used = new Set();
  for (let s = 361; s <= 368; s++) {
    for (let i = 0; i < 8; i++) {
      const e = sec(s).subarray(i * 16, i * 16 + 16);
      const flag = e[0];
      if (flag === 0) continue;
      const count = e.readUInt16LE(1), start = e.readUInt16LE(3);
      const name = e.toString('latin1', 5, 13).trimEnd(), ext = e.toString('latin1', 13, 16).trimEnd();
      const deleted = !!(flag & 0x80), index = (s - 361) * 8 + i;
      const chunks = [], seen = new Set();
      for (let n = start, k = 0; k < count && n && !seen.has(n); k++) {
        seen.add(n);
        const b = sec(n);
        if (!deleted && (b[125] >> 2) !== index) throw new Error(`broken chain in ${name} at sector ${n}`);
        chunks.push(b.subarray(0, b[127] & 0x7f));
        if (!deleted) used.add(n);
        n = ((b[125] & 3) << 8) | b[126];
      }
      files.push({ name: ext ? `${name}.${ext}` : name, flag, deleted, sectors: count, start, data: Buffer.concat(chunks) });
    }
  }
  const spare = [];
  for (let n = 4; n <= 720; n++) if (!used.has(n) && (n < 360 || n > 368) && sec(n).some((x) => x !== 0)) spare.push(n);
  return { files, spare };
}
