// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The part of the Atari's POKEY chip that Sea Chase uses: four channels on the 64 kHz clock (AUDCTL is
// left at 0), with their noise counters. Written for this port from the chip's documented behaviour; it
// has not been compared by ear or by signal with a real machine.

export const CLOCK = 1789790;                     // NTSC processor clock
const SLOW = 28;                                  // machine cycles in a tick of the 64 kHz clock

// A shift register of `bits` bits fed back from two taps, unrolled into its whole period.
function poly(bits, tap) {
  const out = new Uint8Array(2 ** bits - 1);
  let r = 2 ** bits - 1;
  for (let i = 0; i < out.length; i++) {
    out[i] = r & 1;
    r = (r >> 1) | (((r ^ (r >> tap)) & 1) << (bits - 1));
  }
  return out;
}
const POLY4 = poly(4, 1), POLY5 = poly(5, 2), POLY17 = poly(17, 5);

export class Pokey {
  constructor(sampleRate) {
    this.step = CLOCK / sampleRate;               // machine cycles in a sample
    this.registers = new Uint8Array(8);           // AUDF1, AUDC1 ... AUDF4, AUDC4
    this.left = [SLOW, SLOW, SLOW, SLOW];         // cycles to each channel's next pulse
    this.level = [0, 0, 0, 0];
    this.time = 0;
    this.last = 0;                                // the high-pass filter's memory
    this.out = 0;
  }

  write(registers) {
    this.registers.set(registers.subarray ? registers.subarray(0, 8) : registers.slice(0, 8));
  }

  // one sample, -1 to 1
  sample() {
    const end = this.time + this.step;
    let sum = 0;
    for (let n = 0; n < 4; n++) {
      const control = this.registers[n * 2 + 1];
      const volume = control & 0x0f;
      const period = SLOW * (this.registers[n * 2] + 1);
      let at = this.time, high = 0;
      // the share of this sample that the channel's output spends high
      while (at + this.left[n] <= end) {
        at += this.left[n];
        high += this.level[n] * this.left[n];
        this.left[n] = period;
        this.pulse(n, control, Math.floor(at));
      }
      high += this.level[n] * (end - at);
      this.left[n] -= end - at;
      sum += control & 0x10 ? volume : (volume * high) / this.step;
    }
    this.time = end;
    const value = sum / 60;
    this.out = 0.995 * (this.out + value - this.last);
    this.last = value;
    return this.out;
  }

  pulse(n, control, cycle) {
    if (!(control & 0x80) && !POLY5[cycle % POLY5.length]) return;
    if (control & 0x20) this.level[n] ^= 1;
    else {
      const noise = control & 0x40 ? POLY4 : POLY17;
      this.level[n] = noise[cycle % noise.length];
    }
  }

  render(buffer) {
    for (let i = 0; i < buffer.length; i++) buffer[i] = this.sample();
  }
}
