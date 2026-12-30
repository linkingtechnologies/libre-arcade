// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// srand() and rand() as the GNU C library computes them (the default TYPE_3
// additive feedback generator, 31 words). xblackjack seeds it with time(NULL)
// and shuffles by giving each card a rand() value and sorting, so with the same
// seed the port deals the same cards as the original running on glibc. Written
// from the description of the algorithm, not copied from glibc; checked against
// it by tools/compare.mjs. The same file serves xdemineur/ in this collection.

export const RAND_MAX = 2147483647;

export function glibcRand(seed) {
  const state = new Int32Array(31);
  let word = seed >>> 0 === 0 ? 1 : seed | 0;
  state[0] = word;
  for (let i = 1; i < 31; i++) {
    // 16807 * word mod 2147483647, in Schrage's form
    const hi = Math.trunc(word / 127773);
    const lo = word % 127773;
    word = 16807 * lo - 2836 * hi;
    if (word < 0) word += 2147483647;
    state[i] = word;
  }
  let front = 3;
  let rear = 0;
  const rand = () => {
    state[front] = (state[front] + state[rear]) | 0;
    const value = state[front] >>> 1;
    front = (front + 1) % 31;
    rear = (rear + 1) % 31;
    return value;
  };
  for (let i = 0; i < 310; i++) rand();
  return rand;
}
