// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

// Turns the Milanese deck hardwired in milcards.h into one SVG per card,
// decoding it the way HardPic() in scopa.inf does. 0.svg is the back.
//
//   node tools/cards/extract.mjs

import { mkdir, readFile, writeFile } from "node:fs/promises";

const WIDTH = 52;
const HEIGHT = 84;
// Z-machine colours 2..9 as sfrotz 2.54 draws them; index 2 of the data
// (z-colour 4) is never painted, it lets the background show.
export const PALETTE = ["#000000", "#ef0000", null, "#efef00", "#006bb5", "#ff00ff", "#00eeee", "#ffffff"];

export async function decodeCards() {
  const source = await readFile(new URL("../../reference/scopa_z6/source/milcards.h", import.meta.url), "utf8");
  const strings = new Map([...source.matchAll(/^Constant (L\d+) "([a-z]*)";/gm)].map((m) => [m[1], m[2]]));
  const cards = [];
  for (const [, number, body] of source.matchAll(/^\[ CardData(\d+) n;([\s\S]*?)^\];/gm)) {
    const rows = new Map(
      [...body.matchAll(/(\d+): print \(char\) '([a-z])', \(string\) (L\d+);/g)].map((m) => [
        Number(m[1]),
        m[2] + strings.get(m[3]),
      ]),
    );
    const pixels = new Uint8Array(WIDTH * HEIGHT).fill(2);
    let y = 0;
    while (y < HEIGHT) {
      const data = rows.get(y);
      if (!data) throw new Error(`card ${number}: no data for row ${y}`);
      const code = (i) => data.charCodeAt(i) - 97;
      const height = code(0) + 1;
      let x = 0;
      for (let i = 1; x < WIDTH; i += 2) {
        const run = 26 * code(i) + code(i + 1);
        const colour = Math.floor(run / 64);
        const length = (run % 64) + 1;
        for (let dy = 0; dy < height; dy++) pixels.fill(colour, (y + dy) * WIDTH + x, (y + dy) * WIDTH + x + length);
        x += length;
      }
      if (x !== WIDTH) throw new Error(`card ${number}: row ${y} is ${x} wide`);
      y += height;
    }
    cards[Number(number)] = pixels;
  }
  return cards;
}

// Runs of one colour, merged downwards when the next row repeats them.
function toSvg(pixels) {
  const open = new Map();
  const paths = new Map();
  const close = ([colour, x, length, top], bottom) => {
    paths.set(colour, `${paths.get(colour) ?? ""}M${x} ${top}h${length}v${bottom - top}h${-length}z`);
  };
  for (let y = 0; y <= HEIGHT; y++) {
    const present = new Set();
    for (let x = 0; y < HEIGHT && x < WIDTH; ) {
      const colour = pixels[y * WIDTH + x];
      let end = x + 1;
      while (end < WIDTH && pixels[y * WIDTH + end] === colour) end++;
      if (PALETTE[colour]) {
        const key = `${colour},${x},${end - x}`;
        present.add(key);
        if (!open.has(key)) open.set(key, [colour, x, end - x, y]);
      }
      x = end;
    }
    for (const [key, run] of open) {
      if (!present.has(key)) {
        close(run, y);
        open.delete(key);
      }
    }
  }
  const body = [...paths]
    .sort(([a], [b]) => b - a)
    .map(([colour, d]) => `<path fill="${PALETTE[colour]}" d="${d}"/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" shape-rendering="crispEdges">${body}</svg>\n`;
}

export const cardSvgs = async () => (await decodeCards()).map(toSvg);

if (process.argv[1]?.endsWith("extract.mjs")) {
  const out = new URL("../../public/assets/milanese/", import.meta.url);
  await mkdir(out, { recursive: true });
  const svgs = await cardSvgs();
  for (const [number, svg] of svgs.entries()) await writeFile(new URL(`${number}.svg`, out), svg);
  console.log(`${svgs.length} cards written`);
}
