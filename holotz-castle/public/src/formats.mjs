// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later

// Readers for the original files of Holotz's Castle 1.3.14: levels (.hlv),
// sprites (.spr) and TGA pictures. The game reads the author's files as they
// are; nothing is converted on disk.

export const CELL = { BLANK: 0, FLOOR: 1, CONTFLOOR: 2, LADDER: 3, BAR: 4, BREAK: 5 };
export const ENEMY = { BALL: 0, RANDOM: 1, STATIC: 2, MAKER: 3, CHASER: 4 };

/** Little-endian reader over a Uint8Array, like JLib's JRW. */
export class Reader {
  constructor(bytes) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.at = 0;
  }
  need(n) {
    if (this.at + n > this.bytes.length) throw new RangeError(`unexpected end of file at byte ${this.at}`);
    const at = this.at;
    this.at += n;
    return at;
  }
  u8() { return this.view.getUint8(this.need(1)); }
  bool() { return this.u8() !== 0; }
  s32() { return this.view.getInt32(this.need(4), true); }
  u32() { return this.view.getUint32(this.need(4), true); }
  f32() { return this.view.getFloat32(this.need(4), true); }
  raw(n) { const at = this.need(n); return this.bytes.subarray(at, at + n); }
  str() {
    const n = this.u32();
    return String.fromCharCode(...this.raw(n)).replace(/\0+$/, '');
  }
}

function count(reader, what, max) {
  const n = reader.s32();
  if (n < 0 || n > max) throw new RangeError(`bad ${what} count: ${n}`);
  return n;
}

function readCharacter(r) {
  return { subtype: r.u32(), x: r.f32(), y: r.f32(), vMaxX: r.f32(), vMaxY: r.f32(), maxJumpRows: r.s32() };
}

/** A level, field by field in the order HCLevel::Load reads it. */
export function parseLevel(bytes) {
  const r = new Reader(bytes);
  const maxTime = r.s32();
  const theme = r.str();
  const gravity = r.f32();
  const rows = count(r, 'row', 1000);
  const cols = count(r, 'column', 1000);
  const exitRow = r.s32();
  const exitCol = r.s32();
  const cells = [];
  for (let row = 0; row < rows; row++) {
    const line = [];
    for (let col = 0; col < cols; col++) line.push({ type: r.s32(), subtype: r.s32() });
    cells.push(line);
  }
  const character = readCharacter(r);
  const enemies = [];
  for (let i = count(r, 'enemy', 1000); i > 0; i--) {
    const type = r.s32();
    const param1 = r.s32();
    const param2 = r.s32();
    enemies.push({ type, param1, param2, ...readCharacter(r) });
  }
  const objects = [];
  for (let i = count(r, 'object', 1000); i > 0; i--) objects.push({ subtype: r.u32(), x: r.f32(), y: r.f32() });
  const ropes = [];
  for (let i = count(r, 'rope', 1000); i > 0; i--) {
    ropes.push({ period: r.f32(), amplitude: r.s32(), length: r.s32(), subtype: r.u32(), x: r.f32(), y: r.f32() });
  }
  return { maxTime, theme, gravity, rows, cols, exitRow, exitCol, cells, character, enemies, objects, ropes, size: r.at };
}

/** A sprite file (JImageSprite::Load). Frames keep their 16-bit pixels. */
export function parseSprite(bytes) {
  const r = new Reader(bytes);
  const fps = r.u32();
  const numFrames = count(r, 'frame', 1000);
  const loop = r.bool();
  const goBack = r.bool();
  const backwards = r.bool();
  const frames = [];
  for (let i = 0; i < numFrames; i++) {
    const x = r.s32();
    const y = r.s32();
    const width = r.s32();
    const height = r.s32();
    const bpp = r.u8();
    const masks = [r.u32(), r.u32(), r.u32(), r.u32()];
    const colorKey = r.u32();
    const data = r.raw(r.u32());
    if (data.length !== width * height * (bpp >> 3)) throw new RangeError(`frame ${i}: ${data.length} bytes for ${width}x${height}x${bpp}`);
    frames.push({ x, y, width, height, pixels: to565(data, width, height, bpp, masks), colorKey565: keyTo565(colorKey, bpp, masks) });
  }
  return { fps, numFrames, loop, goBack, backwards, frames, size: r.at };
}

export const rgb565 = (red, green, blue) => ((red >> 3) << 11) | ((green >> 2) << 5) | (blue >> 3);

function shiftOf(mask) {
  let shift = 0;
  while (mask && !((mask >>> shift) & 1)) shift++;
  return shift;
}

function channel(value, mask) {
  if (!mask) return 0;
  const shift = shiftOf(mask);
  const max = mask >>> shift;
  return Math.floor((((value & mask) >>> shift) * 255) / max);
}

function keyTo565(key, bpp, masks) {
  if (bpp === 16 && masks[0] === 0xf800) return key;
  return rgb565(channel(key, masks[0]), channel(key, masks[1]), channel(key, masks[2]));
}

function to565(data, width, height, bpp, masks) {
  const bytesPerPixel = bpp >> 3;
  const out = new Uint16Array(width * height);
  for (let i = 0; i < out.length; i++) {
    let value = 0;
    for (let b = 0; b < bytesPerPixel; b++) value |= data[i * bytesPerPixel + b] << (8 * b);
    value >>>= 0;
    out[i] = bpp === 16 && masks[0] === 0xf800 ? value : rgb565(channel(value, masks[0]), channel(value, masks[1]), channel(value, masks[2]));
  }
  return out;
}

/** TGA (types 1, 2, 3 and their RLE forms) to 16-bit pixels, rows top first. */
export function parseTga(bytes) {
  const [idLength, mapType, type] = bytes;
  const mapLength = bytes[5] | (bytes[6] << 8);
  const mapBytes = mapType ? bytes[7] >> 3 : 0;
  const width = bytes[12] | (bytes[13] << 8);
  const height = bytes[14] | (bytes[15] << 8);
  const bytesPerPixel = bytes[16] >> 3;
  const topDown = (bytes[17] & 0x20) !== 0;
  if (![1, 2, 3, 9, 10, 11].includes(type)) throw new RangeError(`unsupported TGA type ${type}`);
  let at = 18 + idLength;
  const palette = bytes.subarray(at, at + mapLength * mapBytes);
  at += mapLength * mapBytes;
  const size = width * height * bytesPerPixel;
  let data;
  if (type & 8) {
    data = new Uint8Array(size);
    let out = 0;
    while (out < size) {
      const header = bytes[at++];
      const run = (header & 127) + 1;
      if (header & 128) {
        for (let i = 0; i < run; i++, out += bytesPerPixel) data.set(bytes.subarray(at, at + bytesPerPixel), out);
        at += bytesPerPixel;
      } else {
        data.set(bytes.subarray(at, at + run * bytesPerPixel), out);
        at += run * bytesPerPixel;
        out += run * bytesPerPixel;
      }
    }
  } else {
    data = bytes.subarray(at, at + size);
  }
  if (data.length < size) throw new RangeError('truncated TGA');
  const pixels = new Uint16Array(width * height);
  for (let y = 0; y < height; y++) {
    const row = topDown ? y : height - 1 - y;
    for (let x = 0; x < width; x++) {
      let from = (row * width + x) * bytesPerPixel;
      let source = data;
      if (mapType) {
        from = data[from] * mapBytes;
        source = palette;
      }
      const gray = !mapType && bytesPerPixel === 1;
      const blue = source[from];
      pixels[y * width + x] = gray ? rgb565(blue, blue, blue) : rgb565(source[from + 2], source[from + 1], blue);
    }
  }
  return { width, height, pixels };
}
