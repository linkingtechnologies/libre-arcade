// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The srand()/rand() of the GNU C library (additive feedback generator, degree 31, separation 3), so that
// the deals are those of the original program on Linux for the same clock value.

export class Rand {
  constructor(seed = 1) {
    this.seed(seed);
  }

  seed(seed) {
    const state = new Int32Array(31);
    let word = seed >>> 0 || 1;
    state[0] = word;
    word |= 0;
    for (let i = 1; i < 31; i++) {
      const hi = Math.trunc(word / 127773);
      const lo = word % 127773;
      word = 16807 * lo - 2836 * hi;
      if (word < 0) word += 2147483647;
      state[i] = word;
    }
    this.state = state;
    this.f = 3;
    this.r = 0;
    for (let i = 0; i < 310; i++) this.next();
  }

  next() {
    const s = this.state;
    const value = (s[this.f] + s[this.r]) | 0;
    s[this.f] = value;
    this.f = (this.f + 1) % 31;
    this.r = (this.r + 1) % 31;
    return value >>> 1;
  }
}
