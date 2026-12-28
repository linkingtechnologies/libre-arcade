// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The sound chip (POKEY), as far as Ant-Eater uses it: four channels on the 64 kHz clock, their
// noise sources and volumes. An approximation written for this port, not a chip-exact emulation.

export const CLOCK = 1789790;              // the processor clock of an NTSC machine
const DIVIDE = 28;                         // the 64 kHz channel clock is one tick every 28 cycles

function poly(bits, tap) {
  const out = new Uint8Array(2 ** bits - 1);
  let r = 1;
  for (let i = 0; i < out.length; i++) {
    out[i] = r & 1;
    r = (r >> 1) | (((r ^ (r >> tap)) & 1) << (bits - 1));
  }
  return out;
}
const P4 = poly(4, 1), P5 = poly(5, 2), P17 = poly(17, 5);

export class Pokey {
  constructor(sampleRate = 44100) {
    this.sampleRate = sampleRate;
    this.registers = new Uint8Array(9);
    this.left = new Int32Array(4).fill(1);   // ticks to the next underflow of each channel
    this.output = new Uint8Array(4);
    this.tick = 0;
    this.fraction = 0;
  }

  write(register, value) { this.registers[register] = value; }

  clock() {
    this.tick++;
    const time = this.tick * DIVIDE;
    for (let c = 0; c < 4; c++) {
      if (--this.left[c] > 0) continue;
      this.left[c] = this.registers[c * 2] + 1;
      const control = this.registers[c * 2 + 1];
      if (!(control & 0x80) && !P5[(time + c) % P5.length]) continue;
      if (control & 0x20) this.output[c] ^= 1;
      else if (control & 0x40) this.output[c] = P4[(time + c) % P4.length];
      else this.output[c] = P17[(time + c) % P17.length];
    }
  }

  level() {
    let sum = 0;
    for (let c = 0; c < 4; c++) {
      const control = this.registers[c * 2 + 1];
      if (control & 0x10) sum += control & 15;            // volume only
      else sum += (control & 15) * (this.output[c] - 0.5);
    }
    return sum / 30;
  }

  // one sample: the average over the channel ticks it covers
  sample() {
    this.fraction += CLOCK / DIVIDE / this.sampleRate;
    let sum = 0, n = 0;
    while (this.fraction >= 1) { this.fraction--; this.clock(); sum += this.level(); n++; }
    return n ? sum / n : this.level();
  }

  // fill a buffer, applying [register, value, moment] writes at their moment (0 to 1) of the buffer
  render(out, writes = []) {
    let next = 0;
    for (let i = 0; i < out.length; i++) {
      while (next < writes.length && writes[next][2] * out.length <= i) { this.write(writes[next][0], writes[next][1]); next++; }
      out[i] = this.sample();
    }
    while (next < writes.length) { this.write(writes[next][0], writes[next][1]); next++; }
    return out;
  }
}
