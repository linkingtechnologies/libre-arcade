// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// java.util.Random, as its documentation defines it, to repeat the original's random choices.

const MASK = (1n << 48n) - 1n;

export class JavaRandom {
  constructor(seed) {
    this.seed = (BigInt(seed) ^ 0x5deece66dn) & MASK;
    this.draws = 0;
  }

  next(bits) {
    this.seed = (this.seed * 0x5deece66dn + 0xbn) & MASK;
    return Number(this.seed >> (48n - BigInt(bits)));
  }

  nextInt(bound) {
    this.draws++;
    if ((bound & -bound) === bound) return Number((BigInt(bound) * BigInt(this.next(31))) >> 31n);
    for (;;) {
      const bits = this.next(31);
      const value = bits % bound;
      if (bits - value + (bound - 1) < 2 ** 31) return value;
    }
  }
}
