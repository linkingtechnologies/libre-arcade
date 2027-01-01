// SPDX-License-Identifier: GPL-3.0-or-later
//
// The cases on which pace.js and xtbot's make_simkeys() are compared, the same
// for a given seed.

import { PAUSE, schedule } from "../public/src/pace.js";

const LETTERS = { Rotate: "k", Right: "l", Left: "j", Drop: " ", [PAUSE]: "*" };

export function paceCases(count, seed) {
  let state = BigInt(seed);
  const below = (n) => {
    state = (state * 6364136223846793005n + 1442695040888963407n) % (1n << 64n);
    return Number((state >> 33n) % BigInt(n));
  };
  return Array.from({ length: count }, () => {
    const empty = below(20);
    const rot = below(4);
    const dx = below(10) - 4;
    return { empty, rot, dx, numbers: Array.from({ length: 24 }, () => below(2 ** 30)) };
  });
}

// What the port types for a case, written as xtbot writes it, and how many
// random numbers it took.
export function paceText({ empty, rot, dx, numbers }) {
  const keys = [...Array(rot).fill("Rotate"), ...Array(Math.abs(dx)).fill(dx > 0 ? "Right" : "Left")];
  let taken = 0;
  const text = schedule(keys, empty, () => numbers[taken++]).map((key) => LETTERS[key]).join("");
  return `${text}|${taken}`;
}

export function paceDifferences(cases, expected) {
  return cases.flatMap((c, i) => {
    const got = paceText(c);
    return got === expected[i] ? [] : [{ ...c, numbers: undefined, expected: expected[i], got }];
  });
}
