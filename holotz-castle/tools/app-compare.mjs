// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The whole game against the original, frame by frame: which screen it is on,
// which story and level, random numbers drawn and every pixel.
//
//   node tools/app-compare.mjs run <work-dir> [name...]   (needs WSL and the oracle)
//
// The scenarios are in tools/scenarios.mjs. Without the original's output,
// `play(scenario, meta)` gives the port's own trace, which the tests check.

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { App, STORIES } from '../public/src/app.mjs';
import { hashPixels, names, read } from './compare.mjs';
import { png } from './png.mjs';
import { scenarios } from './scenarios.mjs';
import { stubFont } from './stub-font.mjs';

export const STATES = ['', 'menu', 'playing', 'paused', 'intro', 'credits', 'script', 'endlevel', 'gameover'];

/** `commands` as the harness reads them; yields what it prints for each frame. */
export function* play(commands, meta) {
  const kept = new Map();
  const app = new App({
    names,
    read,
    fonts: [13, 16, 19].map(stubFont),
    storage: { get: (key) => structuredClone(kept.get(key)), set: (key, value) => kept.set(key, structuredClone(value)) },
    video: meta.video,
    // As the original, which still advertises.
    advert: true,
  });
  let frame = 0;
  for (const [command, argument] of commands) {
    if (command === 'h') {
      app.held.clear();
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].forEach((code, bit) => argument & (1 << bit) && app.held.add(code));
    } else if (command === 'k') {
      // A key let go in the harness does not release the held ones.
      app.events.push([argument, false]);
    } else {
      for (let i = 0; i < argument; i++) {
        const screen = app.step();
        yield { f: ++frame, s: STATES.indexOf(app.state), w: app.story, l: app.levelNumber, n: app.rand.calls, a: app.mixer.events.splice(0), screen };
      }
    }
  }
}

export function difference(mine, theirs) {
  for (const key of ['s', 'w', 'l', 'n']) if (mine[key] !== theirs[key]) return `${key}: port ${mine[key]}, original ${theirs[key]}`;
  if (mine.a.join() !== theirs.a.join()) return `sounds: port [${mine.a}], original [${theirs.a}]`;
  return null;
}

const wslPath = (path) => resolve(path).replace(/^(\w):/, (_, drive) => `/mnt/${drive.toLowerCase()}`).replaceAll('\\', '/');

/** `picture`: { dir, frame } keeps that frame of the original. */
function original(work, name, commands, picture) {
  writeFileSync(`${work}/${name}.in`, commands.map((pair) => pair.join(' ')).join('\n') + '\n');
  const data = wslPath(fileURLToPath(new URL('../public/data', import.meta.url)));
  const shots = picture ? ` '${wslPath(picture.dir)}' ${picture.frame}` : '';
  writeFileSync(
    `${work}/${name}.sh`,
    `bin="$HOME/.cache/holotz-oracle/appharness"\nexport HOME=$(mktemp -d)\n"$bin" '${data}' '${wslPath(work)}/${name}.in'${shots} > '${wslPath(work)}/${name}.jsonl' 2> '${wslPath(work)}/${name}.err'\nrm -rf "$HOME"\n`,
  );
  execFileSync('wsl', ['-d', 'Debian', '--', 'bash', `${wslPath(work)}/${name}.sh`], { env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
  return readFileSync(`${work}/${name}.jsonl`, 'utf8');
}

export function compare(commands, text) {
  const [meta, ...lines] = text.trim().split('\n').map((line) => JSON.parse(line));
  if (meta.stories.join() !== STORIES.join()) throw new Error(`stories: ${meta.stories}`);
  let frames = 0;
  let state = null;
  let badPictures = 0;
  let firstBad = null;
  for (const mine of play(commands, meta)) {
    const theirs = lines[frames++];
    if (!theirs) {
      state ??= `frame ${mine.f}: the original had stopped`;
      break;
    }
    const why = difference(mine, theirs);
    if (why) state ??= `frame ${mine.f}: ${why}`;
    if (hashPixels(mine.screen.pixels) !== theirs.h) {
      badPictures++;
      firstBad ??= { frame: mine.f, state: STATES[mine.s], pixels: mine.screen.pixels.slice() };
    }
  }
  if (!state && frames !== lines.length) state = `port stopped at ${frames}, original at ${lines.length}`;
  return { frames, state, badPictures, firstBad, meta, lines };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [verb, work, ...only] = process.argv.slice(2);
  if (verb !== 'run' || !work) throw new Error('usage: node tools/app-compare.mjs run <work-dir> [name...]');
  mkdirSync(work, { recursive: true });
  for (const [name, commands] of Object.entries(scenarios)) {
    if (only.length && !only.includes(name)) continue;
    const run = compare(commands, original(work, name, commands));
    console.log(`${name}: ${run.frames} frames; state ${run.state ?? 'identical'}; pictures differing ${run.badPictures}`);
    if (run.firstBad) {
      const { frame, pixels } = run.firstBad;
      const shots = `${work}/${name}-pictures`;
      mkdirSync(shots, { recursive: true });
      original(work, name, commands, { dir: shots, frame });
      const bytes = readFileSync(`${shots}/${String(frame).padStart(5, '0')}.rgb565`);
      const theirs = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2);
      const where = [...theirs.keys()].filter((i) => theirs[i] !== pixels[i]);
      const xs = where.map((i) => i % 640);
      const ys = where.map((i) => Math.floor(i / 640));
      console.log(`  first at frame ${frame} (${run.firstBad.state}): ${where.length} pixels, x ${Math.min(...xs)}-${Math.max(...xs)} y ${Math.min(...ys)}-${Math.max(...ys)}; port ${pixels[where[0]]} original ${theirs[where[0]]}`);
      writeFileSync(`${shots}/port.png`, png(pixels, 640, 480));
      writeFileSync(`${shots}/original.png`, png(theirs, 640, 480));
    }
  }
}
