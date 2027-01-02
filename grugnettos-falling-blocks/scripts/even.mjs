// SPDX-License-Identifier: GPL-3.0-or-later
//
// An even random generator for comparing players: Netris's own repeats itself
// after 150 pieces at most. It exists only in these scripts.

// mulberry32, behind the same next() as NetrisRandom.
export function evenRandom(seed) {
  let a = seed;
  return {
    next(min, max1) {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return min + Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max1 - min));
    },
  };
}
