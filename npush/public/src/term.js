// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The part of curses that nPush uses, on a screen of 80 by 24 characters.
// The game draws here; view.js shows it.

export const COLS = 80;
export const ROWS = 24;
export const NORMAL = 0;
export const BOLD = 1;
export const REVERSE = 2;
// an attribute is bold | reverse | colour pair << 2
export const pairOf = (attr) => attr >> 2;

export const ACS = { HLINE: '─', VLINE: '│', ULCORNER: '┌', URCORNER: '┐', LLCORNER: '└', LRCORNER: '┘' };

export class Term {
  constructor() {
    this.chars = new Array(COLS * ROWS);
    this.attrs = new Uint8Array(COLS * ROWS);
    this.attr = NORMAL;
    this.erase();
  }

  erase() {
    this.chars.fill(' ');
    this.attrs.fill(NORMAL);
    this.y = 0;
    this.x = 0;
  }

  attrset(attr) {
    this.attr = attr;
  }

  colorPair(pair) {
    this.attr = (this.attr & (BOLD | REVERSE)) | (pair << 2);
  }

  // Outside the screen the cursor stays where it was.
  move(y, x) {
    if (y < 0 || y >= ROWS || x < 0 || x >= COLS) return false;
    this.y = y;
    this.x = x;
    return true;
  }

  addch(ch) {
    let at = this.y * COLS + this.x;
    if (ch === '\n') {
      // clear the rest of the line and go to the next one
      this.chars.fill(' ', at, (this.y + 1) * COLS);
      this.attrs.fill(NORMAL, at, (this.y + 1) * COLS);
      if (this.y < ROWS - 1) {
        this.y++;
        this.x = 0;
      }
      return;
    }
    this.chars[at] = ch;
    this.attrs[at] = this.attr;
    if (this.x < COLS - 1) {
      this.x++;
    } else if (this.y < ROWS - 1) {
      this.y++;
      this.x = 0;
    }
  }

  print(text) {
    for (const ch of text) this.addch(ch);
  }

  mvaddch(y, x, ch) {
    if (this.move(y, x)) this.addch(ch);
  }

  mvprint(y, x, text) {
    if (this.move(y, x)) this.print(text);
  }

  row(y) {
    return this.chars.slice(y * COLS, (y + 1) * COLS).join('');
  }

  // The same text as the stand-in terminal of the original writes, to compare.
  dump() {
    const lines = [];
    for (let y = 0; y < ROWS; y++) lines.push(this.row(y));
    for (let y = 0; y < ROWS; y++) {
      let line = '';
      for (let x = 0; x < COLS; x++) line += String.fromCharCode(48 + this.attrs[y * COLS + x]);
      lines.push(line);
    }
    lines.push(`cursor ${this.y} ${this.x}`);
    return lines.join('\n');
  }
}
