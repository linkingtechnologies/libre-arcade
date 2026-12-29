// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The game's sounds are Microsoft ADPCM, which browsers do not decode. This
// follows SDL 1.2's decoder (SDL_wave.c, Copyright Sam Lantinga, LGPL-2.1 or
// later), against which it is checked sample for sample.

const ADAPT = [230, 230, 230, 230, 307, 409, 512, 614, 768, 614, 512, 409, 307, 230, 230, 230];

/** The header of an ADPCM file: { rate, channels, blockSize, perBlock, coefficients, data, frames }. */
export function wavHeader(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (at) => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('not a WAV file');
  let format = null;
  for (let at = 12; at + 8 <= bytes.length; ) {
    const size = view.getUint32(at + 4, true);
    const body = at + 8;
    if (tag(at) === 'fmt ') {
      if (view.getUint16(body, true) !== 2) throw new Error('not Microsoft ADPCM');
      format = {
        channels: view.getUint16(body + 2, true),
        rate: view.getUint32(body + 4, true),
        blockSize: view.getUint16(body + 12, true),
        perBlock: view.getUint16(body + 18, true),
        coefficients: Array.from({ length: view.getUint16(body + 20, true) }, (_, i) => [view.getInt16(body + 22 + 4 * i, true), view.getInt16(body + 24 + 4 * i, true)]),
      };
    } else if (tag(at) === 'data' && format) {
      const data = bytes.subarray(body, body + size);
      return { ...format, data, frames: Math.floor(data.length / format.blockSize) * format.perBlock };
    }
    at = body + size + (size & 1);
  }
  throw new Error('WAV file without sound');
}

/** The samples, one Int16Array for each channel. */
export function decodeWav(bytes) {
  const { rate, channels, blockSize, perBlock, coefficients, data, frames } = wavHeader(bytes);
  const out = Array.from({ length: channels }, () => new Int16Array(frames));
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let frame = 0;
  for (let block = 0; block + blockSize <= data.length; block += blockSize) {
    let at = block;
    const coefficient = out.map(() => coefficients[data[at++]]);
    const word = () => {
      const value = view.getInt16(at, true);
      at += 2;
      return value;
    };
    const delta = out.map(() => word() & 0xffff);
    const one = out.map(word);
    const two = out.map(word);
    out.forEach((samples, c) => {
      samples[frame] = two[c];
      samples[frame + 1] = one[c];
    });
    for (let n = 0; n < (perBlock - 2) * channels; n++) {
      const c = n % channels;
      const nibble = n & 1 ? data[at++] & 0x0f : data[at] >> 4;
      let sample = Math.trunc((one[c] * coefficient[c][0] + two[c] * coefficient[c][1]) / 256);
      sample += delta[c] * (nibble & 8 ? nibble - 16 : nibble);
      sample = Math.max(-32768, Math.min(32767, sample));
      delta[c] = Math.max(16, Math.trunc((delta[c] * ADAPT[nibble]) / 256)) & 0xffff;
      two[c] = one[c];
      one[c] = sample;
      out[c][frame + 2 + Math.floor(n / channels)] = sample;
    }
    frame += perBlock;
  }
  return { rate, channels: out };
}
