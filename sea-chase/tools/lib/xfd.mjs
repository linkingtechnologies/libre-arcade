// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// XFD: raw 128-byte sectors, Atari DOS 2 layout.

export function readXfd(disk) {
  const sector = (i) => disk.subarray((i - 1) * 128, i * 128);
  const files = [];
  for (let s = 361; s <= 368; s++) {
    for (let k = 0; k < 8; k++) {
      const e = sector(s).subarray(k * 16, k * 16 + 16);
      if (!e[0]) continue;
      const count = e[1] | (e[2] << 8);
      let next = e[3] | (e[4] << 8);
      const name = e.toString('latin1', 5, 13).trimEnd();
      const ext = e.toString('latin1', 13, 16).trimEnd();
      const chunks = [];
      const seen = new Set();
      while (next && !seen.has(next) && seen.size < count + 1) {
        seen.add(next);
        const b = sector(next);
        chunks.push(b.subarray(0, Math.min(b[127], 125)));
        next = ((b[125] & 3) << 8) | b[126];
      }
      files.push({ slot: (s - 361) * 8 + k, flags: e[0], sectors: count, name: `${name}.${ext}`, data: Buffer.concat(chunks) });
    }
  }
  return files;
}

// Slot 16 is an unclosed DSPSEA.OBJ (flags $43); the closed entry is the real one.
export const fileOf = (files) => (name) => files.find((f) => f.name === name && f.flags === 0x42).data;
