// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

// java.util.Random, bit for bit (the 48-bit generator documented by the Java
// API), kept as two 24-bit halves so every product stays exact in a double.

const TWO24 = 16777216;
const MULT_HI = 0x5de;
const MULT_LO = 0xece66d;

export class JavaRandom {
  constructor(seed = Math.floor(Math.random() * 2 ** 48)) {
    this.setSeed(seed);
  }

  /** Accepts a non-negative integer below 2^48. */
  setSeed(seed) {
    this.lo = ((seed % TWO24) ^ MULT_LO) >>> 0;
    this.hi = ((Math.floor(seed / TWO24) % TWO24) ^ MULT_HI) >>> 0;
  }

  /** The top `bits` (1..32) of the next state, as a signed 32-bit int. */
  next(bits) {
    const low = this.lo * MULT_LO + 0xb;
    const high = Math.floor(low / TWO24) + this.hi * MULT_LO + this.lo * MULT_HI;
    this.lo = low % TWO24;
    this.hi = high % TWO24;
    const top32 = (this.hi * 256 + (this.lo >>> 16)) | 0;
    return bits === 32 ? top32 : (top32 >>> (32 - bits)) | 0;
  }

  nextInt(bound) {
    if (bound === undefined) return this.next(32);
    let r = this.next(31);
    const m = bound - 1;
    if ((bound & m) === 0) return Math.floor((bound * r) / 2147483648);
    for (let u = r; ; u = this.next(31)) {
      r = u % bound;
      if (u - r + m <= 2147483647) return r;
    }
  }

  nextFloat() {
    return this.next(24) / TWO24;
  }

  nextDouble() {
    return (this.next(26) * 134217728 + this.next(27)) / 2 ** 53;
  }
}
