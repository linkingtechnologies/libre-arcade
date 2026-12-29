// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// glibc's default random() generator (the additive feedback "TYPE_3" one),
// so that a given seed places the balls where the original would.
// random()/rand() and srandom()/srand() share one state in glibc.

export function createRandom() {
  const r = new Int32Array(31);
  let f = 3;
  let b = 0;

  function random() {
    r[f] = (r[f] + r[b]) | 0;
    const out = r[f] >>> 1;
    f = (f + 1) % 31;
    b = (b + 1) % 31;
    return out;
  }

  function srandom(seed) {
    let word = seed >>> 0 || 1;
    r[0] = word | 0;
    word |= 0;
    for (let i = 1; i < 31; i++) {
      const hi = Math.trunc(word / 127773);
      const lo = word % 127773;
      word = 16807 * lo - 2836 * hi;
      if (word < 0) word += 2147483647;
      r[i] = word;
    }
    f = 3;
    b = 0;
    for (let i = 0; i < 310; i++) random();
  }

  srandom(1);
  return { random, srandom };
}
