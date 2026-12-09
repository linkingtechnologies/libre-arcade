// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Asylum's file formats, decoded as the shipped game decodes them (docs/m0/DATA-FORMAT-SPECIFICATION.md).
// Pure functions on Uint8Array: no DOM, no Node, so the same code runs in the page and in the tests.

// ----- "Hmr" compression: the Blitz module's Blitz_HammerOp -----
// Re-created, not ported: the Blitz module is ARM code. Written from tools/m0/hammer.mjs (transcribed from SDL 0.3.2
// file.c swi_blitz_hammerop) and checked against Blitz_HammerOp itself, run as ARM code, on every compressed file the
// game loads (test/formats.test.mjs).

export const isHammered = (b) => b.length >= 8 && b[0] === 0x48 && b[1] === 0x6d && b[2] === 0x72; // "Hmr"

export function unhammer(buf) {
  if (!isHammered(buf)) throw new Error('not a Hmr file');
  const fmt = buf[3];
  const len = (buf[4] | (buf[5] << 8) | (buf[6] << 16) | (buf[7] << 24)) >>> 0;
  let a = new Uint8Array(len + 256);
  let n = 0;
  const put = (x) => {
    if (n === a.length) { const b = new Uint8Array(a.length * 2); b.set(a); a = b; }
    a[n++] = x;
  };
  let i = 8;
  while (i < buf.length) {
    const c = buf[i++];
    if (c === 0xff) break; // end
    if (c < 0x10) { // run of one byte
      const k = c === 15 ? 256 : c + 2, d = buf[i++];
      for (let j = 0; j < k; j++) put(d);
    } else if (c < 0x20) { // literal bytes
      const k = (c & 0xf) + 1;
      for (let j = 0; j < k; j++) put(buf[i++]);
    } else if (c < 0x40) { // earlier bytes, walking backwards
      const d = buf[i++];
      let p = n - 1 - ((c & 3) << 8) - d;
      if (p < 0) throw new Error('Hmr: reference before the start');
      const k = ((c & 0x1c) >> 2) + 2;
      for (let j = 0; j < k; j++) put(a[p--]);
    } else if (c < 0x80) { // earlier bytes with a stride of D/4
      const d = buf[i++];
      const D = 1 << (((c & 4) ? (c & 6) + 2 : (c & 6)) >> 1);
      const p = n - 1 - ((c & 1) << 8) - d;
      if (p < 0) throw new Error('Hmr: reference before the start');
      const k = ((c & 0x38) >> 3) + 2;
      for (let j = 0; j < k; j++) put(a[p + Math.trunc((j * D) / 4)]);
    } else { // plain copy, may overlap
      const d = buf[i++];
      let p = n - 1 - ((c & 7) << 8) - d;
      if (p < 0) throw new Error('Hmr: reference before the start');
      const k = ((c & 0x78) >> 3) + 2;
      for (let j = 0; j < k; j++) put(a[p++]);
    }
  }
  if (fmt === 0) return a.slice(0, n);
  // word-interleaved: byte k of the result is plane k%4, index k>>2
  const wlen = (len + 3) >> 2, out = new Uint8Array(n);
  for (let k = 0; k < n; k++) { const s = (k % 4) * wlen + (k >> 2); out[k] = s < n ? a[s] : 0; }
  return out;
}

// A file as the game has it in memory after loading: Hmr files decompressed, the others as they are (D2 loads every
// file through Blitz_HammerOp, which passes uncompressed files through).
export const loaded = (bytes) => (isHammered(bytes) ? unhammer(bytes) : bytes);

export const word = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) | 0;

// ----- FSP1 sprite banks -----
// word 0 "FSP1", word 3 the slot count, word 4+i the byte offset of sprite i (0 = empty). A sprite: bytes w, h, xcen,
// ycen; then h + 1 words, the byte offsets (from the sprite's start) of the first pixel word of each row and of the
// end of the last row; then the pixel words, row after row: bits 0-7 the colour, the rest (y*320 + x) << 8, x and y
// within the sprite. FastSpr also reads a second bank format (not "FSP1"); no file of the game uses it.
// The bank keeps its words (words) as FastSpr reads them; a sprite's rows[r] is the word index of row r's first pixel.
export function fspBank(bytes, name = '') {
  if (word(bytes, 0) !== 0x31505346) throw new Error(`${name}: not an FSP1 bank`);
  const words = new Int32Array(bytes.length >> 2);
  for (let i = 0; i < words.length; i++) words[i] = word(bytes, i * 4);
  const count = words[3];
  const sprites = [];
  for (let i = 0; i < count; i++) {
    const off = words[4 + i];
    if (!off) { sprites.push(null); continue; }
    const w = bytes[off], h = bytes[off + 1], xcen = bytes[off + 2], ycen = bytes[off + 3];
    const rows = new Int32Array(h + 1);
    for (let r = 0; r <= h; r++) rows[r] = (off + words[(off >> 2) + 1 + r]) >> 2;
    sprites.push({ w, h, xcen, ycen, rows });
  }
  return { name, count, sprites, words };
}

// ----- boards (Brain, Neurons.CellN) -----
// 32-byte header (word 1 width, word 2 height), then width*height tile bytes. The board stays raw: the game reads and
// writes it in place.
export function boardInfo(bytes) {
  return { first: word(bytes, 0), width: word(bytes, 4), height: word(bytes, 8), tiles: bytes.length - 32 };
}

// ----- VIDC default palette of mode 13 (the game never changes it) -----
// Bit 7 blue 8, bit 6 green 8, bit 5 green 4, bit 4 red 8, bit 3 blue 4, bit 2 red 4, bits 0-1 the tint added to all
// three; 4-bit VIDC levels, so level L is L*0x11. (DATA-FORMAT-SPECIFICATION.md section 3 gives the same palette as
// SDL's packed 0xBBGGRR words.)
export function paletteRGB(i) {
  const t = i & 3;
  const r = (((i >> 4) & 1) << 3) | (((i >> 2) & 1) << 2) | t;
  const g = (((i >> 6) & 1) << 3) | (((i >> 5) & 1) << 2) | t;
  const b = (((i >> 7) & 1) << 3) | (((i >> 3) & 1) << 2) | t;
  return [r * 0x11, g * 0x11, b * 0x11];
}

// ----- voices (Stasis samples): 44-byte header, word 6 = sample count -----
export function voiceInfo(bytes) {
  return { length: word(bytes, 24), gap: word(bytes, 28), repeat: word(bytes, 32), samples: bytes.length - 44 };
}

// ----- BodgeMusic tunes: "Bodg", section list from byte 8 ended by a byte with bit 7 set -----
export function musicInfo(bytes) {
  if (word(bytes, 0) !== 0x67646f42) throw new Error('not a BodgeMusic file');
  const sections = [];
  for (let p = 8; p < bytes.length; p++) { if (bytes[p] & 0x80) break; sections.push(bytes[p]); }
  return { sections };
}
