// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Places every pile and card inside a box of the given size. No DOM here, so
// the "everything fits, no scrolling" rule can be tested in Node.

import * as K from '../engine/costanti.js';

const RATIO = 1.45; // card height / width
const MAX_W = 112;
export const COMPACT_BELOW = 60; // narrower cards get the large-index face

const chunk = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
const range = (from, count) => Array.from({ length: count }, (_, i) => from + i);

/** Which piles go on which row. `null` is a gap. */
export function rowsFor(g, portrait) {
  const r = g.regole;
  const n = r.numslots;
  const slots = range(g.primaColonna, n);
  const grid = r.nome === 'Blue Moon' || r.nome === 'Monte Carlo';
  let per = n;
  if (r.nome === 'Blue Moon') per = n / r.numstacks;
  else if (r.nome === 'Monte Carlo') per = r.param[1];
  else if (n > 10) {
    const most = portrait ? 7 : n <= 13 ? n : 10;
    per = Math.ceil(n / Math.ceil(n / most));
  }
  const slotRows = chunk(slots, per);

  const hasStock = !(r.variant & K.NODEAL) || (r.variant & K.DECK_SOURCE);
  const left = [];
  // Blue Moon and Midnight Oil only reshuffle: the button does it, no pile.
  if (hasStock && r.nome !== 'Blue Moon' && r.nome !== 'Midnight Oil') left.push(g.tallone);
  if (r.variant & K.DECK_SOURCE) left.push(g.scarti);
  const cells = range(g.ultimaColonna + 1, r.numtmps);
  let right = range(0, r.numstacks);
  if (r.nome === 'Blue Moon') right = []; // only used while redealing
  if (r.nome === 'Monte Carlo') right = [0]; // the pile of removed pairs

  const limit = Math.max(per, 10);
  const cellsApart = left.length + cells.length + right.length > limit;
  if (!cellsApart) left.push(...cells);
  const top = [];
  let cols = per;
  if (left.length + right.length > limit) {
    top.push(left, right);
  } else if (left.length + right.length) {
    cols = Math.max(cols, left.length + right.length + (left.length && right.length && left.length + right.length < per ? 1 : 0));
    const gap = left.length && right.length ? cols - left.length - right.length : 0;
    top.push([...left, ...Array(gap).fill(null), ...right]);
  }
  if (cellsApart && cells.length) top.push(...chunk(cells, portrait && cells.length > 8 ? Math.ceil(cells.length / 2) : limit));
  for (const row of top) cols = Math.max(cols, row.length);
  return { top, slotRows, cols, grid };
}

/**
 * @returns {{cw:number, ch:number, compact:boolean, piles:Array, cards:Array}}
 * `turned` is Blue Moon on a narrow upright screen: its four rows are drawn as
 * columns, read from top to bottom.
 * piles[p] is the drop area {x, y, w, h} (undefined if the pile is not shown);
 * cards[i] is {x, y} for every card that must be drawn.
 */
export function layout(g, width, height, compactFace) {
  const portrait = width < height;
  const { top, slotRows, cols, grid } = rowsFor(g, portrait);
  const gap = Math.max(2, Math.min(10, Math.floor(width / 120)));
  const fanUnits = grid ? 1 : 2.6;
  const units = top.length + slotRows.length * fanUnits;
  const rows = top.length + slotRows.length;

  // 14 cards side by side are too small to tap on a phone held upright.
  if (g.regole.nome === 'Blue Moon' && portrait && width < 14 * 36) return turnedLayout(g, width, height, slotRows, gap);

  let cw = Math.min(MAX_W, Math.floor((width - (cols - 1) * gap) / cols));
  cw = Math.max(16, Math.min(cw, Math.floor((height - rows * gap) / (units * RATIO))));
  let ch = Math.floor(cw * RATIO);
  // Narrow boards (Blue Moon on a phone) have height to spare: taller cards.
  if (grid) ch = Math.max(ch, Math.min(Math.floor(cw * 1.9), Math.floor((height - rows * gap) / units)));
  const compact = compactFace ?? cw < COMPACT_BELOW;

  const piles = [];
  const cards = [];
  const x0 = Math.floor((width - cols * cw - (cols - 1) * gap) / 2);
  const rowX = (count, i) => x0 + Math.floor(((cols - count) * (cw + gap)) / 2) + i * (cw + gap);
  let y = 0;

  for (const row of top) {
    row.forEach((p, i) => {
      if (p === null) return;
      const x = rowX(row.length, i);
      piles[p] = { x, y, w: cw, h: ch };
      if (!g.vuoto(p)) cards[g.ultimaCarta(p)] = { x, y };
    });
    y += ch + gap;
  }

  const rowHeight = grid ? ch : Math.floor((height - y - (slotRows.length - 1) * gap) / slotRows.length);
  const up = Math.max(ch * 0.27, compact ? cw * 0.5 : 0);
  const down = up * 0.4;
  for (const row of slotRows) {
    row.forEach((p, i) => {
      const x = rowX(row.length, i);
      piles[p] = { x, y, w: cw, h: rowHeight };
      if (g.vuoto(p)) return;
      let wanted = 0;
      for (let c = g.primaCarta(p); c < g.ultimaCarta(p); c++) wanted += g.visibili[c] ? up : down;
      const squeeze = wanted > rowHeight - ch ? Math.max(0, rowHeight - ch) / wanted : 1;
      let dy = 0;
      for (let c = g.primaCarta(p); c <= g.ultimaCarta(p); c++) {
        cards[c] = { x, y: y + Math.floor(dy) };
        dy += (g.visibili[c] ? up : down) * squeeze;
      }
    });
    y += rowHeight + gap;
  }
  return { cw, ch, compact, turned: false, piles, cards };
}

function turnedLayout(g, width, height, slotRows, gap) {
  const length = slotRows[0].length;
  const cw = Math.min(90, Math.floor((width - 3 * gap) / slotRows.length));
  const ch = Math.min(52, Math.floor((height - (length - 1) * 2) / length));
  const x0 = Math.floor((width - slotRows.length * cw - (slotRows.length - 1) * gap) / 2);
  const piles = [];
  const cards = [];
  slotRows.forEach((row, x) => row.forEach((p, y) => {
    piles[p] = { x: x0 + x * (cw + gap), y: y * (ch + 2), w: cw, h: ch };
    if (!g.vuoto(p)) cards[g.ultimaCarta(p)] = { x: piles[p].x, y: piles[p].y };
  }));
  return { cw, ch, compact: true, turned: true, piles, cards };
}
