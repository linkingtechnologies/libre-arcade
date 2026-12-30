// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The cards on the cover, as SVG files: the original's own pictures, with the
// stair steps smoothed (Scale2x, twice) so that they stay clean when the cover
// turns and resizes them. The white card under them is drawn anew, with round
// corners. The game itself shows the pictures pixel for pixel.
// usage: node tools/make-cover-cards.mjs

import { mkdirSync, writeFileSync } from 'node:fs';
import { BLACK, CARD_HEIGHT, CARD_WIDTH, RED, createSurface, drawCard } from '../public/src/draw.js';

const CARDS = { 'ace-spades': [0, 3], 'king-hearts': [12, 2], 'queen-clubs': [11, 0], 'jack-diamonds': [10, 1] };
const COLOURS = [BLACK, RED].map((rgb) => ({ rgb, css: `rgb(${rgb.join(',')})` }));
const EDGE = 2; // the outline and the corners stay out of the pictures

/** The card's inside, one number per pixel: 0 white, else a colour. */
function inside(rank, suit) {
  const surface = createSurface(CARD_WIDTH, CARD_HEIGHT);
  drawCard(surface, 0, 0, rank, suit);
  return Array.from({ length: CARD_HEIGHT }, (_, y) => Array.from({ length: CARD_WIDTH }, (_, x) => {
    if (x < EDGE || y < EDGE || x >= CARD_WIDTH - EDGE || y >= CARD_HEIGHT - EDGE) return 0;
    const i = (y * CARD_WIDTH + x) * 4;
    return COLOURS.findIndex(({ rgb }) => rgb.every((value, k) => surface.data[i + k] === value)) + 1;
  }));
}

/** Scale2x (EPX): twice the size, with the corners of the steps filled in. */
function scale2x(image) {
  const at = (x, y) => image[y]?.[x] ?? 0;
  const out = [];
  image.forEach((row, y) => {
    const top = [];
    const bottom = [];
    row.forEach((p, x) => {
      const [a, b, c, d] = [at(x, y - 1), at(x + 1, y), at(x - 1, y), at(x, y + 1)];
      top.push(c === a && c !== d && a !== b ? a : p, a === b && a !== c && b !== d ? b : p);
      bottom.push(d === c && d !== b && c !== a ? c : p, b === d && b !== a && d !== c ? d : p);
    });
    out.push(top, bottom);
  });
  return out;
}

/** One path for a colour: a rectangle for every run of it in every row. */
function path(image, colour) {
  let d = '';
  image.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== colour) continue;
      let end = x;
      while (row[end] === colour) end++;
      d += `M${x} ${y}h${end - x}v1h${x - end}z`;
      x = end;
    }
  });
  return d;
}

const folder = new URL('./cover/', import.meta.url);
mkdirSync(folder, { recursive: true });
for (const [name, [rank, suit]] of Object.entries(CARDS)) {
  const image = scale2x(scale2x(inside(rank, suit)));
  const [width, height] = [CARD_WIDTH * 4, CARD_HEIGHT * 4];
  const paths = COLOURS.map(({ css }, i) => [path(image, i + 1), css]).filter(([d]) => d)
    .map(([d, css]) => `<path fill="${css}" d="${d}"/>`).join('\n');
  writeFileSync(new URL(`${name}.svg`, folder), `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<rect x="3" y="3" width="${width - 6}" height="${height - 6}" rx="24" fill="#fff" stroke="#000" stroke-width="5"/>
${paths}
</svg>
`);
}
console.log(Object.keys(CARDS).length, 'cards in tools/cover/');
