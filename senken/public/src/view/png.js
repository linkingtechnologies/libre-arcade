// SPDX-License-Identifier: GPL-2.0-only
// Reads the PNG files of the game. A canvas would do, but it premultiplies the
// alpha and gives back other values; the original needs the stored ones. Only
// what these pictures use: eight bits, no interlacing, RGB, RGBA or palette.

const CHANNELS = { 2: 3, 3: 1, 6: 4 };

async function inflate(data) {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

function unfilter(raw, height, stride, bpp) {
  const out = new Uint8Array(height * stride);
  let at = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[at++];
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x;
      const left = x >= bpp ? out[i - bpp] : 0;
      const up = y > 0 ? out[i - stride] : 0;
      const corner = x >= bpp && y > 0 ? out[i - stride - bpp] : 0;
      const add = [0, left, up, (left + up) >> 1, paeth(left, up, corner)][filter];
      out[i] = (raw[at++] + add) & 255;
    }
  }
  return out;
}

/**
 * A picture as SDL_image hands it to the game: RGBA bytes, where the pixels the
 * colour key hides have alpha 0 and nothing else. SDL blends a picture with an
 * alpha channel and copies the others, palette or colour key.
 */
export async function decodePng(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks = {};
  const image = [];
  for (let at = 8; at < bytes.length; at += 12 + view.getUint32(at)) {
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    const body = bytes.subarray(at + 8, at + 8 + view.getUint32(at));
    if (type === 'IDAT') image.push(body);
    else chunks[type] = body;
  }
  const head = new DataView(chunks.IHDR.buffer, chunks.IHDR.byteOffset);
  const width = head.getUint32(0);
  const height = head.getUint32(4);
  const [depth, colour, , , interlace] = chunks.IHDR.subarray(8);
  const channels = CHANNELS[colour];
  if (depth !== 8 || interlace || !channels) throw new Error('unsupported PNG');

  const packed = new Uint8Array(await new Blob(image).arrayBuffer());
  const raw = unfilter(await inflate(packed), height, width * channels, channels);
  const rgba = new Uint8Array(width * height * 4);
  const trans = chunks.tRNS;
  // A palette with one tRNS byte: that byte is taken as the index to hide.
  const hidden = colour === 3 && trans?.length === 1 ? trans[0] : -1;
  const key = colour === 2 && trans ? [trans[1], trans[3], trans[5]] : null;
  if (colour === 3 && trans && trans.length !== 1) throw new Error('unsupported PNG palette');

  for (let i = 0; i < width * height; i++) {
    let r;
    let g;
    let b;
    let a = 255;
    if (colour === 3) {
      const index = raw[i];
      [r, g, b] = chunks.PLTE.subarray(index * 3, index * 3 + 3);
      if (index === hidden) a = 0;
    } else {
      [r, g, b] = raw.subarray(i * channels, i * channels + 3);
      if (colour === 6) a = raw[i * 4 + 3];
      else if (key && r === key[0] && g === key[1] && b === key[2]) a = 0;
    }
    if (a) rgba.set([r, g, b, a], i * 4);
  }
  return { width, height, data: rgba, blended: colour === 6, indexed: colour === 3 };
}
