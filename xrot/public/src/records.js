// SPDX-FileCopyrightText: 1997, 1998 Masao Shiraishi
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: LicenseRef-XRot
//
// The three best times of each course, translated from record.c. The original
// keeps a file for all the users of a machine; here it is the browser's storage.

export const NAME_MAX = 10;
export const NO_TIME = 59999;
const KEY = 'xrot.records';
const NAME_KEY = 'xrot.name';

// only what the game's fonts can draw
export function cleanName(name) {
  return [...String(name)]
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return (code >= 32 && code < 127) || (code >= 160 && code < 256);
    })
    .join('')
    .slice(0, NAME_MAX);
}

const empty = () => Array.from({ length: 7 }, () => Array.from({ length: 3 }, () => ({ time: NO_TIME, name: '' })));

export class Records {
  constructor(storage, defaultName) {
    this.storage = storage;
    this.defaultName = defaultName;
    this.courses = empty();
    try {
      const saved = JSON.parse(storage.get(KEY));
      saved.forEach((table, c) => {
        table.forEach((r, i) => {
          if (Number.isInteger(r.time) && r.time >= 0 && this.courses[c]?.[i]) {
            this.courses[c][i] = { time: r.time, name: cleanName(r.name) };
          }
        });
      });
    } catch {
      // nothing saved yet, or not readable: start empty
    }
  }

  get name() {
    return cleanName(this.storage.get(NAME_KEY) ?? '');
  }

  set name(value) {
    this.storage.set(NAME_KEY, cleanName(value));
  }

  table(course) {
    return this.courses[course - 1];
  }

  // rank(): a time goes in only when it is strictly better. Returns 1..3 or 0.
  add(course, time) {
    const table = this.courses[course - 1];
    const at = table.findIndex((r) => time < r.time);
    if (at < 0) return 0;
    table.splice(at, 0, { time, name: this.name || this.defaultName() });
    table.length = 3;
    this.storage.set(KEY, JSON.stringify(this.courses));
    return at + 1;
  }
}
