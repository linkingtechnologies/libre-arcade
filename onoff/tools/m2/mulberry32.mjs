// SPDX-License-Identifier: GPL-3.0-or-later
// M2 evaluation tooling for ONOFF. mulberry32, a small well-mixed 32-bit
// generator: unlike the tests' LCG, consecutive seeds give unrelated numbers.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
