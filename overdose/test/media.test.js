// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The original's files and how the port reads them.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { resample } from '../public/src/audio.js';
import { readPalette, readPicture, readSample, readShapes } from '../public/src/formats.js';
import { Player, period, readModule } from '../public/src/med.js';
import { ASSET_FILES } from '../public/src/screen.js';
import { ASSETS, originalAssets } from '../tools/extract-assets.mjs';

const asset = async (name) => new Uint8Array(await readFile(new URL(`../public/assets/${name}`, import.meta.url)));

test('the files of the page are the ones in the original archive', async () => {
  for (const [name, data] of await originalAssets()) {
    assert.deepEqual(await asset(name), new Uint8Array(data), name);
  }
  assert.deepEqual(Object.values(ASSET_FILES).sort(), [...ASSETS].sort());
});

test('pictures, palettes and shapes have the sizes the game expects', async () => {
  const picture = readPicture(await asset('gfx/gameback5'));
  assert.deepEqual([picture.width, picture.height, picture.pixels.length], [320, 212, 320 * 212]);
  assert.equal(readPalette(await asset('gfx/game.pal')).length, 32);
  const blocks = readShapes(await asset('gfx/blocks7.shp'));
  assert.equal(blocks.length, 37);
  assert.deepEqual(blocks.slice(0, 9).map((s) => s.width), [16, 16, 16, 16, 16, 8, 8, 8, 8]);
  assert.equal(readShapes(await asset('gfx/statusfont.shp')).length, 10);
  assert.equal(readShapes(await asset('gfx/font4.shp2')).length, 48);
});

test('a sample is played at the rate of its Paula period', async () => {
  const sample = readSample(await asset('samps/ButtonClick.1'));
  assert.equal(sample.rate, 8365);
  const out = resample(sample, 48000);
  // 3546895 / 424 bytes a second.
  assert.equal(out.length, Math.floor((sample.data.length * 48000 * 424) / 3546895));
  assert.equal(out[0], sample.data[0] / 128);
});

test('the tune is 4 tracks, 47 positions of 3 ticks a line', async () => {
  const tune = readModule(await asset('samps/dynamite9.med'));
  assert.equal(tune.order.length, 47);
  assert.equal(tune.ticksPerLine, 3);
  assert.equal(tune.blocks.length, 24);
  assert.ok(tune.blocks.every((b) => b.tracks === 4));
  assert.equal(period(13), 428);
  assert.equal(period(41), period(29));
  const lines = tune.order.reduce((n, b) => n + tune.blocks[b].lines, 0);
  // 160.32 seconds, then from the top again.
  assert.equal((lines * tune.ticksPerLine) / 50, 160.32);
});

test('the player gives the same samples however they are asked for', async () => {
  const tune = readModule(await asset('samps/dynamite9.med'));
  const whole = [new Float32Array(48000), new Float32Array(48000)];
  new Player(tune, 48000).render(...whole);
  const player = new Player(tune, 48000);
  const pieces = [new Float32Array(48000), new Float32Array(48000)];
  for (let at = 0; at < 48000; at += 777) {
    player.render(...pieces.map((p) => p.subarray(at, at + 777)));
  }
  assert.deepEqual(pieces, whole);
  assert.ok(whole[1].some((v) => v !== 0));
});
