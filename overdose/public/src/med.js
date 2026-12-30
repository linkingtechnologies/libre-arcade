// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// A player for the one OctaMED module of the game (dynamite9.med, "Dynamite
// Song" by tICE): MMD0, 4 tracks, sampled instruments with or without a loop,
// and two commands, 9 (ticks a line) and C (volume). Blitz Basic calls the
// replay routine once a frame, so a tick is 1/50 s.

export const TICKS_PER_SECOND = 50;
// PAL Paula clock; a sample is played at CLOCK / period bytes a second.
export const CLOCK = 3546895;
// Periods of the first three octaves; MED note 1 is C-1.
const PERIODS = [
  856, 808, 762, 720, 678, 640, 604, 570, 538, 508, 480, 453,
  428, 404, 381, 360, 339, 320, 302, 285, 269, 254, 240, 226,
  214, 202, 190, 180, 170, 160, 151, 143, 135, 127, 120, 113,
];
// Paula: tracks 1 and 4 are on the left, 2 and 3 on the right.
const RIGHT = [0, 1, 1, 0];

// Above the third octave the third is played again, as in OctaMED's own replayer.
export const period = (note) => (note <= 36 ? PERIODS[note - 1] : PERIODS[24 + ((note - 1) % 12)]);

const u16 = (data, at) => (data[at] << 8) | data[at + 1];
const u32 = (data, at) => u16(data, at) * 65536 + u16(data, at + 2);

export function readModule(data) {
  if (String.fromCharCode(...data.subarray(0, 4)) !== 'MMD0') throw new Error('not an MMD0 module');
  const song = u32(data, 8);
  const blocks = u32(data, 16);
  const samples = u32(data, 24);
  const after = song + 63 * 8;
  const count = u16(data, after);
  const order = [...data.subarray(after + 4, after + 4 + u16(data, after + 2))];
  const instruments = Array.from({ length: data[after + 4 + 256 + 23] }, (_, i) => {
    const at = u32(data, samples + 4 * i);
    if (!at) return null;
    if (u16(data, at + 4)) throw new Error('only plain samples are supported');
    const info = song + 8 * i;
    return {
      data: new Int8Array(data.buffer, data.byteOffset + at + 6, u32(data, at)),
      repeat: u16(data, info) * 2,
      repeatLength: u16(data, info + 2) * 2,
      volume: data[info + 6],
    };
  });
  return {
    order,
    ticksPerLine: data[after + 4 + 256 + 5],
    instruments,
    blocks: Array.from({ length: count }, (_, n) => {
      const at = u32(data, blocks + 4 * n);
      const tracks = data[at];
      const lines = data[at + 1] + 1;
      const cells = Array.from({ length: tracks * lines }, (_, i) => {
        const [a, b, c] = data.subarray(at + 2 + 3 * i, at + 5 + 3 * i);
        return { note: a & 0x3f, instrument: (b >> 4) | ((a & 0x80) >> 3) | ((a & 0x40) >> 1), command: b & 15, data: c };
      });
      return { tracks, lines, cells };
    }),
  };
}

/** Plays a module into stereo buffers of -1..1, from its first line, for ever. */
export class Player {
  constructor(module, sampleRate) {
    this.module = module;
    this.sampleRate = sampleRate;
    this.ticksPerLine = module.ticksPerLine;
    this.position = 0;
    this.line = 0;
    this.tick = 0;
    this.left = 0; // output samples left in this tick
    this.fraction = 0;
    this.voices = Array.from({ length: 4 }, () => ({ instrument: null, on: false, at: 0, step: 0, volume: 0 }));
  }

  /** What happens on the first tick of a line. */
  row() {
    const block = this.module.blocks[this.module.order[this.position]];
    for (let t = 0; t < block.tracks; t++) {
      const { note, instrument, command, data } = block.cells[this.line * block.tracks + t];
      const voice = this.voices[t];
      if (instrument) {
        voice.instrument = this.module.instruments[instrument - 1];
        voice.volume = voice.instrument?.volume ?? 0;
      }
      if (note && voice.instrument) {
        voice.on = true;
        voice.at = 0;
        voice.step = CLOCK / period(note) / this.sampleRate;
      }
      // The volume is written in decimal digits: 0x40 is 40.
      if (command === 0xc) voice.volume = Math.min((data >> 4) * 10 + (data & 15), 64);
      if (command === 9 && data) this.ticksPerLine = data;
    }
  }

  nextTick() {
    if (this.tick === 0) this.row();
    if (++this.tick >= this.ticksPerLine) {
      this.tick = 0;
      const block = this.module.blocks[this.module.order[this.position]];
      if (++this.line >= block.lines) {
        this.line = 0;
        this.position = (this.position + 1) % this.module.order.length;
      }
    }
    const exact = this.sampleRate / TICKS_PER_SECOND + this.fraction;
    this.left = Math.floor(exact);
    this.fraction = exact - this.left;
  }

  /** Fills two arrays of the same length. */
  render(left, right) {
    left.fill(0);
    right.fill(0);
    for (let done = 0; done < left.length;) {
      if (!this.left) this.nextTick();
      const n = Math.min(this.left, left.length - done);
      for (const [t, voice] of this.voices.entries()) this.mix(voice, RIGHT[t] ? right : left, done, n);
      done += n;
      this.left -= n;
    }
  }

  mix(voice, out, from, n) {
    if (!voice.on) return;
    const { data, repeat, repeatLength } = voice.instrument;
    const loops = repeatLength > 2;
    const end = loops ? repeat + repeatLength : data.length;
    // Two voices a side, each 8-bit sample times a volume of up to 64.
    const gain = voice.volume / (64 * 128 * 2);
    for (let i = from; i < from + n; i++) {
      if (voice.at >= end) {
        if (!loops) {
          voice.on = false;
          return;
        }
        voice.at = repeat + ((voice.at - repeat) % repeatLength);
      }
      // No interpolation, as Paula has none.
      out[i] += data[Math.floor(voice.at)] * gain;
      voice.at += voice.step;
    }
  }
}
