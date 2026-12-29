// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Follows JLib's JTextMenu (Copyright 2004 Juan Carlos Seijo Pérez,
// LGPL-2.0-or-later): a tree of lines stacked in the bottom right corner.

import { blend } from './surface.mjs';

const COLOUR = [128, 128, 255];
const HIGHLIGHT = [255, 255, 255];

export class Menu {
  /** entries: { label, action?, children? } */
  constructor(font, entries) {
    const render = (list) =>
      list.map((entry) => ({
        ...entry,
        image: font.blended(entry.label, COLOUR),
        highlighted: font.blended(entry.label, HIGHLIGHT),
        children: entry.children?.length ? render(entry.children) : null,
      }));
    this.top = render(entries);
    this.root();
  }
  root() {
    this.branch = this.top;
    this.at = 0;
    this.above = [];
  }
  get current() {
    return this.branch[this.at];
  }
  key(code, shift = false) {
    const move = (step) => (this.at = (this.at + step + this.branch.length) % this.branch.length);
    if (code === 'Tab') move(shift ? -1 : 1);
    else if (code === 'ArrowUp' || code === 'ArrowLeft') move(-1);
    else if (code === 'ArrowDown' || code === 'ArrowRight') move(1);
    else if (code === 'Enter' || code === 'NumpadEnter') {
      const entry = this.current;
      if (entry.action) entry.action();
      else if (entry.children) {
        this.above.push([this.branch, this.at]);
        this.branch = entry.children;
        this.at = 0;
      }
    } else if (code === 'Escape' && this.above.length) [this.branch, this.at] = this.above.pop();
  }
  draw(screen) {
    let y = screen.height - this.branch.reduce((sum, entry) => sum + entry.image.height, 0);
    this.branch.forEach((entry, i) => {
      const image = i === this.at ? entry.highlighted : entry.image;
      blend(image, screen, screen.width - entry.image.width, y);
      y += entry.image.height;
    });
  }
}
