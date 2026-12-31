// The page and the files it is made of.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { assets } from '../tools/replay.mjs';
import { WORDS } from '../public/src/words.js';

const at = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(at(path), 'utf8');
const sha = (path) => createHash('sha256').update(readFileSync(at(path))).digest('hex');
const html = read('public/index.html');

test('the original in reference/ is untouched', () => {
  const lines = read('reference/SHA256SUMS').trim().split('\n');
  assert.equal(lines.length, 74);
  for (const line of lines) {
    const [hash, path] = line.split(/\s+\*?/);
    assert.equal(sha(`reference/${path}`), hash, path);
  }
});

test('levels, pictures and sounds are the files of the original', () => {
  const original = 'reference/space-logic-adventure/dist/assets';
  for (const n of ['_list', 1, 2, 3, 4, 5, 6, 7]) assert.equal(sha(`public/data/levels/${n}.txt`), sha(`${original}/levels/${n}.txt`));
  for (const n of ['background.png', 'tileset.png']) assert.equal(sha(`public/assets/${n}`), sha(`${original}/${n}`));
  for (const n of ['menu', 'level', 'level_completed', 'game_over']) assert.equal(sha(`public/sounds/${n}.ogg`), sha(`${original}/sounds/${n}.ogg`));
});

test('the licences of the material travel with the page', () => {
  for (const name of ['MIT-space-logic-adventure.txt', 'CC-BY-3.0.txt', 'Kenney-Space-Kit.txt', 'OFL-VT323.txt']) {
    assert.ok(existsSync(at(`public/licenses/${name}`)), name);
    assert.ok(html.includes(`licenses/${name}`), `${name} is not linked`);
  }
});

test('the help ends with the credit line, in both languages', () => {
  const link = '<a href="https://github.com/linkingtechnologies/libre-arcade" target="_blank" rel="noopener">Libre Arcade</a>';
  assert.ok(html.includes(`<p>Ported to the browser by ${link}.</p>\n    </article>`));
  assert.ok(html.includes(`<p>Portato nel browser da ${link}.</p>\n    </article>`));
  assert.ok(html.includes('<a href="../../index.html">Libre Arcade</a>'));
});

test('nothing is loaded from elsewhere but the visit counter', () => {
  const loaded = [...html.matchAll(/(?:src|<link[^>]*href)="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(loaded.filter((u) => u.startsWith('http')), ['https://gc.zgo.at/count.js']);
  for (const file of ['style.css', 'src/main.js', 'src/audio.js', 'src/load.js']) {
    assert.doesNotMatch(read(`public/${file}`), /https?:\/\//, file);
  }
});

test('every button under the game sends a key the game knows', () => {
  const keys = [...html.matchAll(/data-key="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(keys.sort(), ['Down', 'Escape', 'Left', 'Right', 'Up']);
});

test('both languages fit the window of the game with the glyphs there are', async () => {
  const { screen, levels } = await assets();
  assert.equal(WORDS.it.messages.length, levels.length);
  const lines = [];
  for (const words of Object.values(WORDS)) {
    lines.push([words.toStart, 50, 1], [words.toMenu, 50, 1], [words.finished, 80, 3], [words.lost, 80, 3],
      [words.congratulations, 90, 3], [words.allFinished, 60, 3], [words.credits.idea, 45, 2],
      [words.credits.music, 45, 2], ...words.messages.map((m) => [m, 40, 1]),
      ...levels.map((l) => [`> ${words.menu.code}: ${l.code}_`, 50, 2, 150]));
  }
  for (const [text, size, outline, margin = 0] of lines) {
    assert.ok(screen.layout(text, size, outline).width <= 860 - margin, `${text} is too wide`);
    for (const c of text) assert.ok(screen.glyphs[`${size}/0`][c.codePointAt(0)], `no glyph for ${c}`);
  }
});
