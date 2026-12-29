// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Writes screenshots/ from the port's own screen: the title and two moments of
// a scripted game. Also the playfield of the cover, a scene composed for it with
// the game's ball, marker and colours.   node tools/screenshots.mjs

import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";
import { createScreen } from "../public/src/screen.js";
import { makeScript, traceOf } from "./scripts.mjs";
import { createSession } from "./trace-host.mjs";

function png({ width, height, pixels }) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) raw.writeUIntBE(pixels[y * width + x], y * (width * 3 + 1) + 1 + x * 3, 3);
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const save = (name, screen) => writeFileSync(new URL(`../screenshots/${name}`, import.meta.url), png(screen));

const options = { player: "carver", seed: 2, steps: 8000 };
const script = makeScript(options);
const screen = createScreen();
const session = createSession({ seed: options.seed, screen });
save("02-title.png", screen);

let best = null;
let later = null;
for (const command of script) {
  session.run(command);
  const s = session.game.inspect();
  if (s.stav !== 0 || command !== "T") continue;
  // In play: a good part claimed and the longest line being drawn.
  const claimed = screen.pixels.reduce((n, v) => n + (v === 0xbfbfbf ? 1 : 0), 0);
  const trail = screen.pixels.subarray(0, 800 * 500).reduce((n, v) => n + (v === 0x0000ff ? 1 : 0), 0);
  if (claimed > 40000 && claimed < 250000 && trail && (!best || trail > best.trail))
    best = { trail, pixels: screen.pixels.slice() };
  if (!later || claimed > later.claimed) later = { claimed, pixels: screen.pixels.slice() };
}
save("01-in-play.png", { width: 800, height: 520, pixels: (best ?? later).pixels });
save("03-claimed.png", { width: 800, height: 520, pixels: later.pixels });

// ---- the cover's playfield, 200 x 107 ----

const field = createScreen(0x87ceeb, 200, 107);
const sprite = traceOf(["T", "D o", "U o", "T", "T"])
  .find((line) => line.startsWith("BALL "))
  .slice(5)
  .trim()
  .split(" ")
  .map((hex) => parseInt(hex, 16));

// Claimed ground as the game shows it: grey, lit from the top left. One digit
// per cell of 10 pixels.
const GROUND = [
  "00000000000000000000",
  "00000000000000000000",
  "00000000000000001111",
  "00000000000000001111",
  "11100000000000011111",
  "11100000000000011111",
  "11111100000001111111",
  "11111100000001111111",
  "11111111111111111111",
  "11111111111111111111",
  "11111111111111111111",
];
const ground = (x, y) => y >= GROUND.length || x < 0 || x >= 20 || (y >= 0 && GROUND[y][x] === "1");
GROUND.forEach((row, y) => {
  for (let x = 0; x < row.length; x++) {
    if (!ground(x, y)) continue;
    const [px, py] = [x * 10, y * 10];
    field.fillRectangle(0xbfbfbf, px, py, 10, 10);
    if (!ground(x, y - 1)) field.fillRectangle(0xffffff, px, py, 10, 2);
    if (!ground(x - 1, y)) field.fillRectangle(0xffffff, px, py, 2, 10);
    if (!ground(x, y + 1)) field.fillRectangle(0x404040, px, py + 8, 10, 2);
    if (!ground(x + 1, y)) field.fillRectangle(0x404040, px + 8, py, 2, 10);
  }
});

// The line being drawn, from the ground on the left, and its end.
field.fillRectangle(0x0000ff, 44, 25, 1, 35);
field.fillRectangle(0x0000ff, 44, 25, 70, 1);
field.fillArc(0x000000, 111, 21, 8, 8);
field.drawArc(0xffffff, 111, 21, 8, 8);

for (const [x, y] of [[15, 8], [78, 47], [137, 12], [172, 1], [108, 66]])
  sprite.forEach((colour, i) => {
    if (colour !== 0x87ceeb) field.fillRectangle(colour, x + (i % 10), y + Math.floor(i / 10), 1, 1);
  });
save("cover-field.png", field);
