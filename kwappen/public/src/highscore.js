// SPDX-FileCopyrightText: 2001-2004 Jens Schulz
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The table of the 50 best times of KWappen (lower is better), without its
// file. An empty place counts as 99999 seconds.

export const PLACES = 50;
export const EMPTY = 99999;
export const NAME_LENGTH = 19; // the original reads the last name with fgets(20)

export const emptyTable = () => [];

/** Where a time goes (0..49), or -1. A time equal to another goes after it. */
export function place(table, seconds) {
  for (let i = 0; i < PLACES; i++) {
    if (seconds < (table[i]?.seconds ?? EMPTY)) return i;
  }
  return -1;
}

export function insert(table, seconds, name) {
  const position = place(table, seconds);
  if (position === -1) return table;
  const next = [...table];
  next.splice(position, 0, { seconds, name });
  return next.slice(0, PLACES);
}

/** A stored table, or an empty one if it is not one. */
export function parse(text) {
  try {
    const list = JSON.parse(text);
    if (!Array.isArray(list)) return emptyTable();
    return list
      .filter((e) => Number.isInteger(e?.seconds) && typeof e.name === 'string')
      .slice(0, PLACES);
  } catch {
    return emptyTable();
  }
}
