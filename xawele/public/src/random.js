// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The C library's srand48 and lrand48, which the original uses for the computer's first move.

export function createRandom(seed) {
  let x = ((BigInt(seed) & 0xffffffffn) << 16n) | 0x330en;
  return {
    lrand48() {
      x = (x * 0x5deece66dn + 0xbn) & 0xffffffffffffn;
      return Number(x >> 17n);
    },
  };
}
