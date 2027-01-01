// The page, its words and the files it is made of.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { parseFont } from '../public/src/font.js';
import { CARS, TRACKS } from '../public/data/data.js';
import { TEXT } from '../public/src/text.js';

const at = (path) => new URL(`../${path}`, import.meta.url);
// A checkout on Windows may write the text files with CRLF.
const read = (path) => readFileSync(at(path), 'utf8').replace(/\r\n/g, '\n');
const sha = (path) => createHash('sha256').update(readFileSync(at(path))).digest('hex');
const html = read('public/index.html');
const sources = readdirSync(at('public/src')).map((name) => `public/src/${name}`);

test('the original in reference/ is untouched', () => {
  const lines = read('reference/SHA256SUMS').trim().split(/\r?\n/);
  assert.equal(lines.length, 153);
  for (const line of lines) {
    const [hash, path] = line.split(/\s+\*?/);
    assert.equal(sha(`reference/${path}`), hash, path);
  }
});

test('pictures and sounds are the files of the original, two cars under new names', () => {
  const copies = {
    'cricket1.glf': 'fonts/cricket1.glf',
    'tiles.png': 'tilesets/default/tiles.png',
    'title.png': 'images/title.png',
    'signs.png': 'images/signs.png',
    'bombsprite.png': 'images/bombsprite.png',
    'needle.png': 'images/needle.png',
    'kph.png': 'images/KPH.png',
    'rpm.png': 'images/RPM.png',
    'yellow1.png': 'images/lights/yellow1.png',
    'yellow2.png': 'images/lights/yellow2.png',
    'green.png': 'images/lights/green.png',
    'engine.wav': 'sounds/engine.wav',
    'mud.wav': 'sounds/mud.wav',
    'bang.wav': 'sounds/bang_6.wav',
    'explosion.ogg': 'sounds/Explosion.ogg',
    'sedan.png': 'cars/concept_sedan/concept_sedan.png',
    'formula.png': 'cars/ferrari-f1/ferrari-f1-sprite.png',
    'roadster.png': 'cars/dodge-viper/dodge-viper-sprite.png',
  };
  for (const [to, from] of Object.entries(copies)) {
    assert.equal(sha(`public/data/${to}`), sha(`reference/toycars-0.3.10/data/${from}`), to);
  }
  assert.deepEqual(CARS.map((c) => c.id), ['sedan', 'formula', 'roadster']);
  assert.equal(TRACKS.length, 7);
});

test('neither the title song nor the names of real makes are in the game', () => {
  const files = readdirSync(at('public'), { recursive: true }).map(String);
  assert.ok(!files.some((f) => /music|motor.?car.?song|\.mp3$|\.mod$/i.test(f)), files.join(' '));
  for (const path of ['public/index.html', 'public/data/data.js', ...sources]) {
    assert.doesNotMatch(read(path), /ferrari|dodge|viper/i, path);
  }
  assert.ok(!files.some((f) => /ferrari|viper|celica/i.test(f)));
});

test('the help ends with the credit line, in both languages', () => {
  const link = '<a href="https://github.com/linkingtechnologies/libre-arcade" target="_blank" rel="noopener">Libre Arcade</a>';
  assert.ok(html.includes(`<p>Ported to the browser by ${link}.</p>\n  </div>`));
  assert.ok(html.includes(`<p>Portato nel browser da ${link}.</p>\n  </div>`));
  assert.ok(html.includes('<a href="../../index.html" data-say="arcade">Libre Arcade</a>'));
});

test('nothing is loaded from elsewhere but the visit counter', () => {
  const loaded = [...html.matchAll(/(?:src|<link[^>]*href)="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(loaded.filter((u) => u.startsWith('http')), ['https://gc.zgo.at/count.js']);
  for (const path of ['public/style.css', ...sources]) assert.doesNotMatch(read(path), /https?:\/\//, path);
});

test('both languages have every word, and the canvas ones have their letters in the font', () => {
  assert.deepEqual(Object.keys(TEXT.it).sort(), Object.keys(TEXT.en).sort());
  for (const name of html.matchAll(/data-say="(\w+)"/g)) assert.equal(typeof TEXT.en[name[1]], 'string', name[1]);

  const bytes = readFileSync(at('public/data/cricket1.glf'));
  const font = parseFont(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  for (const t of Object.values(TEXT)) {
    const written = [
      ...t.main, t.chooseType, ...t.types, t.chooseTrack, t.addPlayer(12), t.aiPlayer, t.humanPlayer, t.done,
      t.chooseCar(12), t.particles(10000), t.fuse(180), t.sounds(true), t.sounds(false), t.cancel, t.save, t.paused,
      ...t.credits, t.anyKey, t.hud.laps(-1, 4), t.hud.finish('12.34'), t.hud.best('inf'), t.hud.wrong, t.hud.lose,
      t.hud.win, ...CARS.map((c) => c.name), ...TRACKS.map((track) => track.name), 'v. 0.3.10',
    ];
    for (const line of written) {
      for (const c of line) assert.ok(c === ' ' || font.has(c.charCodeAt(0)), `no letter "${c}" for ${line}`);
    }
  }
});
