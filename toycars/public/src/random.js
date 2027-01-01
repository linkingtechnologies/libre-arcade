// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The generator the original draws its dust and explosions from. CarGame.cpp defines its own drand48() as
// random() / RAND_MAX (the guard meant for Windows is true everywhere), so this is the GNU C library's random():
// an additive feedback generator of degree 31, seeded by srandom().

const M31 = 2147483647;

export function gameRandom(seed = 1) {
  const state = new Int32Array(31);
  let word = seed | 0 || 1;
  state[0] = word;
  for (let i = 1; i < 31; i++) {
    const high = Math.trunc(word / 127773);
    const low = word % 127773;
    word = 16807 * low - 2836 * high;
    if (word < 0) word += M31;
    state[i] = word;
  }
  let front = 3;
  let rear = 0;
  const next = () => {
    state[front] = (state[front] + state[rear]) | 0;
    const value = state[front] >>> 1;
    front = (front + 1) % 31;
    rear = (rear + 1) % 31;
    return value;
  };
  for (let i = 0; i < 310; i++) next();
  return () => next() * (1.0 / M31);
}
