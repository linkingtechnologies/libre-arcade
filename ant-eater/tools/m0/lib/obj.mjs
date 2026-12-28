// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Atari DOS binary load file: segments of start, end, bytes.
export function segments(buf) {
  const out = [];
  for (let p = 0; p + 4 <= buf.length;) {
    if (buf.readUInt16LE(p) === 0xffff) p += 2;
    const start = buf.readUInt16LE(p), end = buf.readUInt16LE(p + 2);
    p += 4;
    out.push({ start, end, data: buf.subarray(p, p + end - start + 1) });
    p += end - start + 1;
  }
  return out;
}

// The 8K cartridge ($A000-$BFFF) made of the four loadable files of the disk.
// ANTSET.CHR was saved from $5B30 and belongs at $BB30, hence the shift.
export function cartridge(file) {
  const cart = Buffer.alloc(8192), used = new Uint8Array(8192), overlaps = [];
  for (const [name, shift] of [['DSPANT.OBJ', 0], ['DATANT.OBJ', 0], ['TITLE.OBJ', 0], ['ANTSET.CHR', 0x6000]]) {
    for (const s of segments(file(name))) s.data.forEach((b, i) => {
      const at = s.start + shift + i - 0xa000;
      if (used[at]) overlaps.push(at + 0xa000);
      used[at] = 1; cart[at] = b;
    });
  }
  return { cart, covered: used.reduce((a, b) => a + b, 0), overlaps };
}
