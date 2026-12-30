// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Reads the two Aminet archives in reference/: LHA with level 0 or 1 headers,
// methods -lh0- (stored) and -lh5- (LZSS and Huffman). Each file is checked
// against the CRC-16 in its header.

const WINDOW = 0x2000;

function crc16(data) {
  let crc = 0;
  for (const byte of data) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
  }
  return crc;
}

function bitReader(data) {
  let at = 0;
  const bit = () => {
    const byte = data[at >> 3] ?? 0;
    const value = (byte >> (7 - (at & 7))) & 1;
    at++;
    return value;
  };
  return (count) => {
    let value = 0;
    for (let i = 0; i < count; i++) value = (value << 1) | bit();
    return value;
  };
}

// A canonical Huffman code from the code lengths; `only` is the symbol of a
// block that uses no bits at all.
function huffman(lengths, only) {
  if (only !== undefined) return () => only;
  const symbols = [];
  const count = new Array(17).fill(0);
  for (let length = 1; length <= 16; length++) {
    lengths.forEach((l, symbol) => {
      if (l === length) {
        symbols.push(symbol);
        count[length]++;
      }
    });
  }
  return (bits) => {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let length = 1; length <= 16; length++) {
      code |= bits(1);
      if (code - first < count[length]) return symbols[index + code - first];
      index += count[length];
      first = (first + count[length]) << 1;
      code <<= 1;
    }
    throw new Error('LHA: bad Huffman code');
  };
}

// Code lengths of the two small alphabets (the one for lengths and positions).
function readSmall(bits, size, countBits, special) {
  const n = bits(countBits);
  if (n === 0) return huffman([], bits(countBits));
  const lengths = new Array(size).fill(0);
  for (let i = 0; i < n;) {
    let length = bits(3);
    if (length === 7) while (bits(1)) length++;
    lengths[i++] = length;
    if (i === special) i += bits(2);
  }
  return huffman(lengths);
}

// Code lengths of the literal and match length alphabet, themselves coded.
function readLiterals(bits, small) {
  const n = bits(9);
  if (n === 0) return huffman([], bits(9));
  const lengths = new Array(510).fill(0);
  for (let i = 0; i < n;) {
    const c = small(bits);
    if (c === 0) i += 1;
    else if (c === 1) i += bits(4) + 3;
    else if (c === 2) i += bits(9) + 20;
    else lengths[i++] = c - 2;
  }
  return huffman(lengths);
}

function decodeLh5(packed, size) {
  const bits = bitReader(packed);
  const out = new Uint8Array(size);
  let at = 0;
  let left = 0;
  let literal;
  let position;
  while (at < size) {
    if (left === 0) {
      left = bits(16);
      literal = readLiterals(bits, readSmall(bits, 19, 5, 3));
      position = readSmall(bits, 14, 4, -1);
    }
    left--;
    const c = literal(bits);
    if (c < 256) {
      out[at++] = c;
      continue;
    }
    let j = position(bits);
    if (j > 1) j = (1 << (j - 1)) + bits(j - 1);
    const distance = j + 1;
    if (distance > WINDOW) throw new Error('LHA: distance beyond the window');
    for (let n = c - 253; n > 0 && at < size; n--, at++) {
      out[at] = at >= distance ? out[at - distance] : 0x20;
    }
  }
  return out;
}

/** Every file of an archive, as a Map from its path to its bytes. */
export function readLha(archive) {
  const data = new Uint8Array(archive);
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const latin1 = (from, to) => String.fromCharCode(...data.subarray(from, to));
  const files = new Map();
  let at = 0;
  while (at < data.length && data[at] !== 0) {
    const headerSize = data[at];
    const method = latin1(at + 2, at + 7);
    const level = data[at + 20];
    if (level > 1) throw new Error(`LHA: header level ${level}`);
    let packedSize = view.getUint32(at + 7, true);
    const size = view.getUint32(at + 11, true);
    const nameLength = data[at + 21];
    let name = latin1(at + 22, at + 22 + nameLength);
    const crc = view.getUint16(at + 22 + nameLength, true);
    let start = at + 2 + headerSize;
    if (level === 1) {
      // Extended headers follow, counted in the packed size.
      let next = view.getUint16(start - 2, true);
      let folder = '';
      while (next) {
        const body = latin1(start + 1, start + next - 2);
        if (data[start] === 1) name = body;
        if (data[start] === 2) folder = body.replace(/\xff/g, '/');
        const following = view.getUint16(start + next - 2, true);
        start += next;
        packedSize -= next;
        next = following;
      }
      name = folder + name;
    }
    const packed = data.subarray(start, start + packedSize);
    let content;
    if (method === '-lh5-') content = decodeLh5(packed, size);
    else if (method === '-lh0-') content = packed.slice();
    else if (method !== '-lhd-') throw new Error(`LHA: method ${method}`);
    if (content) {
      if (crc16(content) !== crc) throw new Error(`LHA: wrong CRC for ${name}`);
      files.set(name.replace(/\\/g, '/'), content);
    }
    at = start + packedSize;
  }
  return files;
}
