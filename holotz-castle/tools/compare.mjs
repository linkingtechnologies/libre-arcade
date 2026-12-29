// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The port against the original, frame by frame: state, random numbers drawn
// and every pixel.
//
//   node tools/compare.mjs run <input.txt> <oracle.jsonl> <story> <level> [pictures]
//
// Without the oracle's output, `port(story, level, input)` gives the port's own
// trace, which the tests check against hashes recorded from the oracle.

import { fileURLToPath, pathToFileURL } from 'node:url';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseLevel } from '../public/src/formats.mjs';
import { Level } from '../public/src/level.mjs';
import { Mixer } from '../public/src/sound.mjs';
import { wavHeader } from '../public/src/wav.mjs';
import { loadTheme, picture } from '../public/src/theme.mjs';
import { png } from './png.mjs';
import { stubFont } from './stub-font.mjs';

const data = fileURLToPath(new URL('../public/data/', import.meta.url));
export const names = readdirSync(data, { recursive: true }).map((name) => name.replaceAll('\\', '/'));
export const read = (name) => new Uint8Array(readFileSync(data + name));
const themes = new Map();
const soundLength = (name) => wavHeader(read(`sound/${name}.wav`)).frames;

export function openLevel(story, number, options) {
  const path = `stories/${story}/level${String(number).padStart(3, '0')}.hlv`;
  const level = parseLevel(read(path));
  if (!themes.has(level.theme)) themes.set(level.theme, loadTheme(read, names, level.theme));
  const background = names.includes(`${path}.tga`) ? picture(read(`${path}.tga`)) : null;
  return new Level(level, themes.get(level.theme), background, { font: stubFont(19), mixer: new Mixer(null, soundLength), ...options });
}

export function hashPixels(pixels) {
  let h = 2166136261;
  for (let i = 0; i < pixels.length; i++) h = Math.imul(h ^ pixels[i], 16777619);
  return (h >>> 0).toString(16).padStart(8, '0');
}

export const parseInput = (text) => text.trim().split('\n').map((line) => line.trim().split(/\s+/).map(Number));

const actor = (c) => [c.state, c.x, c.y, c.vx, c.vy, c.sprite.cur];

/** Plays the input and yields, for each frame, what the oracle prints. */
export function* port(story, number, input) {
  const level = openLevel(story, number);
  let frame = 0;
  let result = 0;
  for (const [count, actions] of input) {
    for (let i = 0; i < count && result === 0; i++) {
      result = level.step(actions);
      const screen = level.draw();
      yield {
        f: ++frame,
        r: result,
        c: actor(level.character),
        e: level.enemies.map(actor),
        o: level.objects.map((o) => o.state).join(''),
        x: level.exit.state,
        t: level.timeLeft(),
        n: level.rand.calls,
        a: level.mixer.events.splice(0),
        screen,
      };
    }
  }
}

/** The first difference between a port frame and the oracle's line, or null. */
export function difference(mine, theirs) {
  for (const key of ['r', 'o', 'x', 't', 'n']) if (mine[key] !== theirs[key]) return `${key}: port ${mine[key]}, original ${theirs[key]}`;
  if (mine.a.join() !== theirs.a.join()) return `sounds: port [${mine.a}], original [${theirs.a}]`;
  const rows = [['c', mine.c, theirs.c], ...theirs.e.map((e, i) => [`e${i}`, mine.e[i], e])];
  for (const [who, a, b] of rows) {
    if (b.some((value, i) => Math.fround(value) !== a[i])) return `${who}: port ${a}, original ${b}`;
  }
  return null;
}

/** Compares a whole run with the oracle's output. */
export function compare(story, number, input, oracleText) {
  const lines = oracleText.trim().split('\n').map((line) => JSON.parse(line));
  let frames = 0;
  let state = null;
  let badPictures = 0;
  let firstBad = null;
  for (const mine of port(story, number, input)) {
    const theirs = lines[frames++];
    if (!theirs) {
      state ??= `frame ${mine.f}: the original had stopped`;
      break;
    }
    const why = difference(mine, theirs);
    if (why) state ??= `frame ${mine.f}: ${why}`;
    if (hashPixels(mine.screen.pixels) !== theirs.h) {
      badPictures++;
      firstBad ??= { frame: mine.f, pixels: mine.screen.pixels.slice() };
    }
  }
  if (!state && frames !== lines.length) state = `port stopped at ${frames}, original at ${lines.length}`;
  return { frames, state, badPictures, firstBad, result: lines.at(-1).r, lines };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [inputFile, oracleFile, story, number, pictures] = process.argv.slice(2);
  const run = compare(story, Number(number), parseInput(readFileSync(inputFile, 'utf8')), readFileSync(oracleFile, 'utf8'));
  console.log(`${story} ${number}: ${run.frames} frames, result ${run.result}; state ${run.state ?? 'identical'}; pictures differing ${run.badPictures}`);
  if (run.firstBad) {
    console.log(`first picture differs at frame ${run.firstBad.frame}`);
    if (pictures) {
      const bytes = readFileSync(`${pictures}/${String(run.firstBad.frame).padStart(5, '0')}.rgb565`);
      const original = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2);
      const where = [...original.keys()].filter((i) => original[i] !== run.firstBad.pixels[i]);
      const xs = where.map((i) => i % 640);
      const ys = where.map((i) => Math.floor(i / 640));
      console.log(`${where.length} pixels in x ${Math.min(...xs)}-${Math.max(...xs)} y ${Math.min(...ys)}-${Math.max(...ys)}`);
      writeFileSync(`${pictures}/port.png`, png(run.firstBad.pixels, 640, 480));
      writeFileSync(`${pictures}/original.png`, png(original, 640, 480));
    }
  }
}
