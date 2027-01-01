// SPDX-License-Identifier: GPL-3.0-or-later
//
// The pace of the opponent in a match: make_simkeys of xtbot.c (Roger Espel
// Llima, 1996), the function that put waits between the keys xtbot typed. xtbot
// waited one fall step of xtris at each of them, so a wait was one row of fall
// and the limit on the waits was a number of rows. Here the length of a wait is
// the speed chosen for the match (SPEEDS in match.js) and the piece falls at
// Netris's own speed, so the limit is still counted in rows and the number of
// waits follows from it. See ../../../specs/players.md.

export const PAUSE = "*";

// keys: the commands that take the piece to its place, without the drop.
// emptyRows: the rows above the pile, 19 at most (xtbot looks no further).
// random: a non-negative whole number, as my_rand() gave.
// wait, row: how long a wait lasts and how long the piece takes to fall a row,
// in the same unit. In xtbot they were the same.
// Returns the keys with PAUSE where a step goes by; two more waits and the drop
// close the list.
export function schedule(keys, emptyRows, random, wait = 1, row = 1) {
  const list = [...keys];
  const length = list.length;
  if (length) {
    // The waits may cost all the empty rows but four: more of them on a low
    // board, none when the pile is near the top, and never two in a row.
    const affordable = Math.floor(((emptyRows - 4) * row) / wait);
    let waits = Math.max(0, Math.min(affordable, length - 1));
    let at = 0;
    const next = () => { at = at + 1 < list.length ? at + 1 : 0; };
    for (; waits; --waits) {
      for (let steps = 1 + (random() % (3 * length)); steps; --steps) {
        next();
        while (list[at] === PAUSE || list[at + 1] === PAUSE || at + 1 === list.length) next();
      }
      list.splice(at + 1, 0, PAUSE);
    }
  }
  return [...list, PAUSE, PAUSE, "Drop"];
}
