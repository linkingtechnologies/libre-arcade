// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Pictures as arrays of RGB bytes: from an XWD dump, from the port's screen,
// and to PNG for looking at them.

import { crc32, deflateSync } from 'node:zlib';

/** A rectangle of a 32 bits per pixel ZPixmap XWD dump. */
export function readXwd(data, x, y, width, height) {
  const word = (i) => data.readUInt32BE(i * 4);
  const start = word(0) + word(19) * 12;
  const littleEndian = word(7) === 0;
  const stride = word(12);
  if (word(11) !== 32) throw new Error(`${word(11)} bits per pixel`);
  const out = Buffer.alloc(width * height * 3);
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const p = start + (y + row) * stride + (x + col) * 4;
      const value = littleEndian ? data.readUInt32LE(p) : data.readUInt32BE(p);
      out.writeUIntBE(value & 0xffffff, (row * width + col) * 3, 3);
    }
  }
  return out;
}

/** The port's screen (RGBA in memory) as RGB. */
export function rgb(screen) {
  const bytes = new Uint8Array(screen.buffer, screen.byteOffset, screen.byteLength);
  const out = Buffer.alloc(screen.length * 3);
  for (let i = 0; i < screen.length; i++) out.set(bytes.subarray(i * 4, i * 4 + 3), i * 3);
  return out;
}

export function png(pixels, width, height) {
  const chunk = (type, body) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(body.length);
    head.write(type, 4);
    const tail = Buffer.alloc(4);
    tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])));
    return Buffer.concat([head, body, tail]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const lines = Buffer.alloc(height * (width * 3 + 1));
  for (let y = 0; y < height; y++) pixels.copy(lines, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
  return Buffer.concat([
    Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(lines, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
