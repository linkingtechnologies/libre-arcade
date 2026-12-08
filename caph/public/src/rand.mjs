// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The C library random-number generators that Caph 1.1's phys_fly() calls through rand().
//
// The original seeds rand() once, with srand(SDL_GetTicks()) at start-up (caph.c, main), and then only phys_fly() draws
// from it. Which generator that is depends on the C library the game was linked with:
//   - GlibcRandom: glibc's rand()/random() (TYPE_3 additive feedback generator, RAND_MAX = 2^31 - 1), the Linux builds.
//   - MsvcrtRandom: Microsoft's msvcrt.dll rand() (linear congruential, RAND_MAX = 32767), the mingw32 Windows release.
// Both are reproduced bit for bit; GlibcRandom is checked against the native harness (test/rand.test.mjs).

export class GlibcRandom {
  static RAND_MAX = 2147483647;

  constructor(seed = 1) {
    this.srand(seed);
  }

  // glibc __srandom_r for TYPE_3 (degree 31, separation 3).
  srand(seed) {
    const r = new Int32Array(34);
    let word = seed | 0;
    if (word === 0) word = 1;
    r[0] = word;
    for (let i = 1; i < 31; i++) {
      // 16807 * word % 2147483647 without overflow (Schrage's method), exactly as glibc does it in 32-bit signed ints.
      const hi = Math.trunc(word / 127773);
      const lo = word % 127773;
      word = 16807 * lo - 2836 * hi;
      if (word < 0) word += 2147483647;
      r[i] = word;
    }
    this.state = new Int32Array(31);
    for (let i = 0; i < 31; i++) this.state[i] = r[i];
    this.f = 3;
    this.r = 0;
    for (let i = 0; i < 310; i++) this.rand();
  }

  // glibc __random_r for TYPE_3.
  rand() {
    const s = this.state;
    s[this.f] = (s[this.f] + s[this.r]) | 0;
    const result = (s[this.f] >>> 1) & 0x7fffffff;
    this.f = (this.f + 1) % 31;
    this.r = (this.r + 1) % 31;
    return result;
  }
}

export class MsvcrtRandom {
  static RAND_MAX = 32767;

  constructor(seed = 1) {
    this.srand(seed);
  }

  srand(seed) {
    this.holdrand = seed >>> 0;
  }

  rand() {
    this.holdrand = (Math.imul(this.holdrand, 214013) + 2531011) >>> 0;
    return (this.holdrand >>> 16) & 0x7fff;
  }
}
