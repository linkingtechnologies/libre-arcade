// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Raw 16-bit frames (as the oracle saves them) to PNG, for looking at them.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

export function png(pixels, width, height) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = pixels[y * width + x];
      const at = y * (width * 3 + 1) + 1 + x * 3;
      raw[at] = ((p >> 11) * 255) / 31;
      raw[at + 1] = (((p >> 5) & 63) * 255) / 63;
      raw[at + 2] = ((p & 31) * 255) / 31;
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const head = Buffer.alloc(4);
    head.writeUInt32BE(data.length);
    const tail = Buffer.alloc(4);
    tail.writeUInt32BE(crc32(body));
    return Buffer.concat([head, body, tail]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

if (process.argv[1]?.endsWith('png.mjs') && process.argv[3]) {
  const bytes = readFileSync(process.argv[2]);
  writeFileSync(process.argv[3], png(new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2), 640, 480));
}
