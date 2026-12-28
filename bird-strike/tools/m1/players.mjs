// SPDX-License-Identifier: GPL-3.0-only
// Scripted players for the oracle. Each takes the lockstep and returns the input of the next step.
import { KEY } from '../../public/src/game.js';

export function generator(seed) {
  let s = seed >>> 0 || 1;
  return (n) => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s % n;
  };
}

const NAME = [...'ace pilot'].map((c) => c.charCodeAt(0));

/** Holds random keys for random stretches, pauses now and then and switches the sound off and on. */
export function randomPlayer(seed) {
  const random = generator(seed);
  let keys = [KEY.start];
  let hold = 0;
  return () => {
    if (hold-- <= 0) {
      hold = random(25);
      keys = [KEY.right, KEY.left, KEY.fire, KEY.start].filter((k) => random(k === KEY.fire ? 2 : 4) === 0);
      const rare = random(60);
      if (rare === 0) keys.push(KEY.quiet);
      if (rare === 1) keys.push(KEY.sound);
      if (rare === 2) keys.push(KEY.rest);
    }
    return { keys, typed: random(40) === 0 ? [random(2) ? 82 : 90] : [], line: [NAME[random(3)], ...NAME, 127, 13] };
  };
}

/** Follows the diving plane and keeps firing; `jitter` makes it miss the centre, for wing hits and pigeons. */
export function hunter(seed, jitter = 0) {
  const random = generator(seed);
  let offset = 0;
  return (lockstep) => {
    const m = lockstep.m;
    if (random(50) === 0) offset = jitter ? random(2 * jitter + 1) - jitter : 0;
    let column = null;
    for (let i = 0; i < 6; i++) {
      const at = 0x2d14 + 5 * i;
      if (!(m[at + 3] & 0x80) && m[at] & 0xc0) column = m[at + 3];
    }
    const target = column === null ? 36 : column + offset;
    const keys = [KEY.fire, KEY.start];
    if (m[0x2d70] < target) keys.push(KEY.right);
    if (m[0x2d70] > target) keys.push(KEY.left);
    return { keys, line: [...NAME, 13] };
  };
}

/** Puts the note pointer two places before the end of the list, so that the next pigeon completes the stave. */
export function nearlyFullStave(lockstep) {
  const m = lockstep.m;
  let end = m[0x2382];
  while (m[0x2382 + ((end + 1) & 0xff)] !== 0) end++;
  if (end - m[0x2382] > 1) lockstep.poke(0x2382, end - 1);
}
