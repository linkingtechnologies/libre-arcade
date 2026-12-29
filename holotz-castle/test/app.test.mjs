// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { App } from '../public/src/app.mjs';
import { parseScript } from '../public/src/script.mjs';
import { decodeWav, wavHeader } from '../public/src/wav.mjs';
import { compare } from '../tools/app-compare.mjs';
import { stubFont } from '../tools/stub-font.mjs';
import { names, read } from '../tools/compare.mjs';
import { scenarios } from '../tools/scenarios.mjs';

const recorded = (name) => gunzipSync(readFileSync(new URL(`fixtures/app/${name}.jsonl.gz`, import.meta.url))).toString();

for (const [name, commands] of Object.entries(scenarios)) {
  test(`the ${name} scenario looks as in the original`, () => {
    const run = compare(commands, recorded(name));
    assert.equal(run.state, null);
    assert.equal(run.badPictures, 0, `first at frame ${run.firstBad?.frame}`);
  });
}

test('the comparison notices a different picture', () => {
  const commands = scenarios.menu;
  const changed = recorded('menu').replace(/"h":"[0-9a-f]{8}"/, '"h":"00000000"');
  assert.equal(compare(commands, changed).badPictures, 1);
});

test('every script reads; only one Swedish line is left out', () => {
  const short = [];
  for (const name of names.filter((n) => n.endsWith('.hcs'))) {
    const text = new TextDecoder().decode(read(name));
    const written = text.match(/^\s*(\{\s*)?\[\s*[A-Z]+/gm).length;
    const kept = parseScript(text).flat().length;
    if (kept !== written) short.push([name, written - kept]);
  }
  assert.deepEqual(short, [['stories/holotzcastle/script/sv/level016.hcs', 1]]);
});

// What SDL 1.2 reads from each file (appharness --wav): rate, channels, bytes
// and an FNV hash of the 16-bit samples.
const SDL = readFileSync(new URL('fixtures/wav.txt', import.meta.url), 'utf8').trim().split('\n');

test('every sound decodes to the samples SDL gets', () => {
  assert.equal(SDL.length, names.filter((n) => n.endsWith('.wav')).length);
  for (const line of SDL) {
    const [file, rate, count, bytes, hash] = line.split(' ');
    const sound = decodeWav(read(`sound/${file}`));
    assert.equal(sound.rate, Number(rate));
    assert.equal(sound.channels.length, Number(count));
    let h = 2166136261;
    let length = 0;
    const { frames } = wavHeader(read(`sound/${file}`));
    for (let i = 0; i < frames; i++) {
      for (const channel of sound.channels) {
        for (const byte of [channel[i] & 0xff, (channel[i] >> 8) & 0xff]) h = Math.imul(h ^ byte, 16777619);
        length += 2;
      }
    }
    assert.equal(length, Number(bytes), file);
    assert.equal((h >>> 0).toString(16).padStart(8, '0'), hash, file);
  }
});

test('the comparison notices a different sound call', () => {
  const changed = recorded('menu').replace('play HCMainTitle -1 1000', 'play HCMainTitle -1 900');
  assert.match(compare(scenarios.menu, changed).state, /sounds:/);
});

test('the game itself shows no advertisement', () => {
  const app = new App({ names, read, fonts: [13, 16, 19].map(stubFont), storage: { get: () => null, set: () => {} } });
  assert.equal(app.intro.fun, null);
  // The first frames are black and then the logo, not the white advertisement.
  assert.equal(app.step().pixels[0], 0);
  for (let i = 0; i < 40; i++) app.step();
  assert.ok(app.intro.logo.alpha > 0);
  app.go('credits');
  app.step();
  assert.equal(app.state, 'credits');
});
