// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Wraps the screen so that the game's texts appear in the chosen language, and
// can be redrawn when the language changes in the middle of a screen: for each
// text the pixels under it, and the pixels it left, are remembered.

import { translate } from "./i18n.js";

const HEIGHT = 20;
const ASCENT = 16;
const CHAR = 10;

export function createTextLayer(screen, settings) {
  const drawString = screen.drawString;
  const texts = new Map(); // "x,y" or the row -> what was drawn there
  const tr = (text) => translate(text, settings.language, settings.touch);

  function box(x, y, length) {
    const x0 = Math.max(x, 0);
    const y0 = Math.max(y - ASCENT, 0);
    return { x0, y0, w: Math.min(x + length * CHAR, screen.width) - x0, h: Math.min(y - ASCENT + HEIGHT, screen.height) - y0 };
  }

  function copy({ x0, y0, w, h }) {
    const out = new Uint32Array(Math.max(w, 0) * Math.max(h, 0));
    for (let j = 0; j < h; j++) {
      const at = (y0 + j) * screen.width + x0;
      out.set(screen.pixels.subarray(at, at + w), j * w);
    }
    return out;
  }

  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const untouched = (entry) => same(copy(entry.area), entry.after);

  function restore(entry) {
    const { x0, y0, w, h } = entry.area;
    for (let j = 0; j < h; j++)
      screen.pixels.set(entry.under.subarray(j * w, (j + 1) * w), (y0 + j) * screen.width + x0);
  }

  function put(key, color, x, y, original) {
    // The centred texts were placed for the length of the text as shown.
    const shown = tr(original);
    const area = box(x, y, shown.length);
    const old = texts.get(key);
    let under = copy(area);
    // The same text drawn twice keeps what was under it the first time.
    if (old && old.original === original && old.x === x && untouched(old)) under = old.under;
    drawString(color, x, y, shown);
    texts.set(key, { color, x, y, original, area, under, after: copy(area) });
  }

  screen.textWidth = (text) => tr(text).length * CHAR;
  screen.drawString = (color, x, y, text) => put(`${y}`, color, x, y, text);

  return {
    // Draws again, in the current language, the texts still on the screen.
    refresh() {
      const alive = [...texts].filter(([, entry]) => untouched(entry));
      texts.clear();
      for (const [, entry] of alive) restore(entry);
      for (const [key, entry] of alive) {
        // The status line starts at 0; the others are centred as in the C.
        const x = entry.x === 0 ? 0 : Math.trunc(screen.width / 2) - Math.trunc((tr(entry.original).length * CHAR) / 2);
        put(key, entry.color, x, entry.y, entry.original);
      }
      screen.markDirty();
    },
  };
}
