// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Compares the port's screens with the original's, pixel by pixel.
//
//   node tools/original/oracle.mjs run WORKDIR      (makes the captures)
//   node tools/original/pictures.mjs WORKDIR [--save DIR]
//
// Each scenario's steps file is played again on the port's Game, and at every
// `shot` the whole screen is compared with the capture of the same name. Left
// out: the pointer and the time bar, which depend on the instant of the capture,
// and the score once there is one, as it counts the time bar. Also the line the
// port drops from the title page.
// --save writes the port's screens that differ, as PPM. --record writes, when
// nothing differs, test/fixtures/screens.json: the steps and a hash of every
// screen, which `npm test` replays.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Game } from '../../public/src/game.js';
import { LEVELS } from '../../public/src/levels.js';
import { loadAssets } from '../../public/src/screen.js';

// `chance` is left out: the bombs fall where the original's random numbers say.
const SCENARIOS = ['random', 'solve', 'bombs', 'screens'];

/** The 320 x 212 screen out of a dump: each Amiga pixel is 2 x 2 from (98, 86). */
function capture(path) {
  const data = readFileSync(path);
  const word = (i) => data.readUInt32BE(4 * i);
  const body = data.subarray(word(0) + 12 * word(19));
  const line = word(12);
  const step = word(11) / 8;
  return (x, y) => {
    const o = (86 + 2 * y) * line + (98 + 2 * x) * step;
    return [body[o + 2], body[o + 1], body[o]];
  };
}

// Screens of 200 lines start 6 lines below the game's.
const topOf = (lines) => (212 - lines) / 2;

/** What the port shows, as [r, g, b] for each pixel of its screen. */
function rendered(game) {
  const colours = new Array(game.lines * 320);
  for (let y = 0; y < game.lines; y++) {
    for (let x = 0; x < 320; x++) colours[y * 320 + x] = game.shown ? game.palette[game.shown.pixels[y * 320 + x]] : [0, 0, 0];
  }
  for (const { shape, x, y } of game.sprites) {
    for (let j = 0; j < shape.height; j++) {
      for (let i = 0; i < shape.width; i++) {
        const c = shape.pixels[j * shape.width + i];
        if (c && y + j >= 0 && y + j < game.lines && x + i >= 0 && x + i < 320) colours[(y + j) * 320 + x + i] = game.palette[c];
      }
    }
  }
  return colours;
}

const skipped = (game, name, x, y) => {
  // PRESS ESCAPE TO QUIT, which the port leaves out.
  if (name === 'title' && y >= 188 && y < 196) return true;
  if (game.view === 'game' && x >= 212 && x < 304 && y >= 169 && y <= 179) return true;
  if (game.score && game.view === 'game' && x >= 212 && x < 304 && y >= 186 && y <= 193) return true;
  // The first line of the Hall of Shame, where the new score is.
  if (game.score && game.view === 'text' && x >= 200 && x < 264 && y >= 65 && y < 73) return true;
  const { mx, my } = game.player;
  // The pointer, where the screen shows one.
  // The paused screen holds the pointer of the frame it was copied from.
  return (game.sprites.length > 0 || name === 'paused') && Math.abs(x - mx + 0.5) < 8 && Math.abs(y - my + 0.5) < 8;
};

const readAsset = async (name) => new Uint8Array(readFileSync(new URL(`../../public/assets/${name}`, import.meta.url)));

/**
 * Plays a steps file on the port and calls `shot(name, game)` at every picture.
 * `patch` holds test levels that replace the first ones, as in the patched copy
 * of the original.
 */
export async function replay({ steps, patch = [] }, shot) {
  const assets = await loadAssets(readAsset);
  const game = new Game(assets, { random: () => 0, levels: [...patch, ...LEVELS.slice(patch.length)] });
  const pointer = { x: 8, y: 8, down: false };
  const run = (seconds) => {
    for (let i = 0; i < Math.round(seconds * 50); i++) game.frame({ ...pointer });
  };
  // The capture starts about four seconds into the first title page.
  run(4);
  for (const line of steps.split('\n')) {
    const [command, a, b] = line.trim().split(' ');
    if (command === 'goto') {
      Object.assign(pointer, { x: Number(a), y: Number(b) });
      run(0.4);
    } else if (command === 'home') {
      Object.assign(pointer, { x: 8, y: 8 });
      run(1);
    } else if (command === 'click') {
      pointer.down = true;
      run(Number(a ?? 0.12));
      pointer.down = false;
      run(0.5);
    } else if (command === 'sleep') {
      run(Number(a));
    } else if (command === 'xdotool') {
      pointer.down = a === 'mousedown';
    } else if (command === 'shot') {
      shot(a, game);
    }
  }
}

/** A hash of the port's screen, without the parts that are left out. */
export function fingerprint(game, name) {
  const colours = rendered(game);
  const hash = createHash('sha256');
  for (let y = 0; y < game.lines; y++) {
    for (let x = 0; x < 320; x++) {
      if (!skipped(game, name, x, y)) hash.update(Uint8Array.from(colours[y * 320 + x]));
    }
  }
  return hash.digest('hex');
}

export async function compare(work, { save = null, log = console.log } = {}) {
  const results = [];
  const record = [];
  for (const scenario of SCENARIOS) {
    const dir = join(work, scenario);
    if (!existsSync(join(dir, 'steps'))) continue;
    const { patch = [] } = JSON.parse(readFileSync(join(dir, 'expected.json'), 'utf8'));
    const steps = readFileSync(join(dir, 'steps'), 'utf8');
    const shots = [];
    record.push({ scenario, steps, patch, shots });
    await replay({ steps, patch }, (name, game) => {
      const at = capture(join(dir, 'out', `${name}.xwd`));
      const colours = rendered(game);
      const top = topOf(game.lines);
      let compared = 0;
      let different = 0;
      let box = [320, 212, -1, -1];
      for (let y = 0; y < game.lines; y++) {
        for (let x = 0; x < 320; x++) {
          if (skipped(game, name, x, y)) continue;
          compared++;
          const seen = at(x, y + top);
          if (seen.every((v, i) => v === colours[y * 320 + x][i])) continue;
          different++;
          box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)];
        }
      }
      results.push({ scenario, name, compared, different });
      shots.push({ name, sha256: fingerprint(game, name) });
      log(`${scenario}/${name}: ${different} of ${compared} pixels differ` + (different ? ` in ${box.join(',')}` : ''));
      if (different && save) {
        mkdirSync(save, { recursive: true });
        const bytes = Buffer.from(colours.flat());
        writeFileSync(join(save, `${scenario}-${name}.ppm`), Buffer.concat([Buffer.from(`P6\n320 ${game.lines}\n255\n`), bytes]));
      }
    });
  }
  return { results, record };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [work, flag, dir] = process.argv.slice(2);
  if (!work) console.log('usage: node tools/original/pictures.mjs WORKDIR [--save DIR | --record]');
  else {
    const { results, record } = await compare(work, { save: flag === '--save' ? dir : null });
    const bad = results.filter((r) => r.different);
    console.log(`${results.length} screens, ${results.reduce((n, r) => n + r.compared, 0)} pixels, ${bad.length} screens with differences`);
    if (flag === '--record') {
      if (bad.length) throw new Error('not recording: the port and the original differ');
      writeFileSync(new URL('../../test/fixtures/screens.json', import.meta.url), JSON.stringify(record, null, 1) + '\n');
      console.log('written test/fixtures/screens.json');
    }
  }
}
