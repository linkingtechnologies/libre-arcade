// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Readers for the game's own files, as they are in the original archive:
// IFF pictures and palettes (ILBM), Blitz Basic 2 shape files and 8SVX samples.

const text = (data, at) => String.fromCharCode(...data.subarray(at, at + 4));
const u16 = (data, at) => (data[at] << 8) | data[at + 1];
const u32 = (data, at) => u16(data, at) * 65536 + u16(data, at + 2);

/** The chunks of an IFF FORM of the given type. */
export function chunks(data, type) {
  if (text(data, 0) !== 'FORM' || text(data, 8) !== type) throw new Error(`not an IFF ${type} file`);
  const found = new Map();
  for (let at = 12; at + 8 <= data.length;) {
    const size = u32(data, at + 4);
    found.set(text(data, at), data.subarray(at + 8, at + 8 + size));
    at += 8 + size + (size & 1);
  }
  return found;
}

/** ByteRun1: runs and literals, filling `out`. */
function unpack(body, out) {
  let from = 0;
  let to = 0;
  while (to < out.length && from < body.length) {
    const n = body[from++];
    if (n < 128) {
      out.set(body.subarray(from, from + n + 1), to);
      from += n + 1;
      to += n + 1;
    } else if (n > 128) {
      out.fill(body[from++], to, to + 257 - n);
      to += 257 - n;
    }
  }
  return out;
}

/**
 * Bit planes to one colour number a pixel. `planes` holds, for each row,
 * `depth` rows of `rowBytes` bytes when interleaved, or all the rows of one
 * plane after another.
 */
function chunky(planes, width, height, depth, rowBytes, interleaved) {
  const pixels = new Uint8Array(width * height);
  for (let p = 0; p < depth; p++) {
    for (let y = 0; y < height; y++) {
      const row = rowBytes * (interleaved ? y * depth + p : p * height + y);
      for (let x = 0; x < width; x++) {
        if (planes[row + (x >> 3)] & (0x80 >> (x & 7))) pixels[y * width + x] |= 1 << p;
      }
    }
  }
  return pixels;
}

/**
 * The colours of a CMAP chunk, as [r, g, b]. The game shows 12-bit colour, as
 * the first Amigas did: the high four bits of each value, twice.
 */
export function readPalette(data) {
  const map = chunks(data, 'ILBM').get('CMAP');
  const shown = (v) => (v >> 4) * 17;
  return Array.from({ length: map.length / 3 }, (_, i) => [shown(map[3 * i]), shown(map[3 * i + 1]), shown(map[3 * i + 2])]);
}

/** A picture: {width, height, pixels}. */
export function readPicture(data) {
  const found = chunks(data, 'ILBM');
  const header = found.get('BMHD');
  const width = u16(header, 0);
  const height = u16(header, 2);
  const depth = header[8];
  if (header[9] === 1) throw new Error('a mask plane is not expected');
  const rowBytes = ((width + 15) >> 4) << 1;
  const size = rowBytes * depth * height;
  const planes = header[10] ? unpack(found.get('BODY'), new Uint8Array(size)) : found.get('BODY');
  return { width, height, pixels: chunky(planes, width, height, depth, rowBytes, true) };
}

/**
 * A shape file: one 32-byte header (width, height, depth, bytes a row, ...)
 * and the bit planes for each shape. A shape never made has an empty header.
 */
export function readShapes(data) {
  const shapes = [];
  for (let at = 0; at + 32 <= data.length;) {
    const [width, height, depth, rowBytes] = [0, 2, 4, 6].map((i) => u16(data, at + i));
    const size = rowBytes * height * depth;
    const planes = data.subarray(at + 32, at + 32 + size);
    shapes.push(size ? { width, height, pixels: chunky(planes, width, height, depth, rowBytes, false) } : null);
    at += 32 + size;
  }
  return shapes;
}

/** An 8SVX sample: {rate, data} with signed 8-bit data. */
export function readSample(data) {
  const found = chunks(data, '8SVX');
  const header = found.get('VHDR');
  if (header[15] !== 0) throw new Error('compressed samples are not supported');
  const body = found.get('BODY');
  return { rate: u16(header, 12), data: new Int8Array(body.buffer, body.byteOffset, body.length) };
}
