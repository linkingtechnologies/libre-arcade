// The seven levels and the rules they use.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseList } from '../public/src/game.js';
import { Level, PLAYING, WON, LOST, TOP, BOTTOM } from '../public/src/level.js';
import { solve } from '../tools/solve.mjs';
import { FRAME } from '../tools/replay.mjs';

const read = (name) => readFileSync(new URL(`../public/data/levels/${name}`, import.meta.url), 'utf8');
const levels = parseList(read('_list.txt')).map((level) => ({ ...level, text: read(level.file) }));

const start = (text) => {
  const level = new Level(text, 1);
  level.change(PLAYING, 0);
  return level;
};
const run = (level, from, seconds) => {
  let now = from;
  for (; now < from + seconds * 1e6 && level.state === PLAYING; now += FRAME) level.update(now);
  return now;
};

test('there are seven levels, each with its code and message', () => {
  assert.deepEqual(levels.map((l) => l.code),
    ['EASY', 'TURNS', 'FENCES', 'DURABILITY', 'TELEPORT', 'DETACHED', 'CHALLENGE']);
  for (const level of levels) assert.ok(level.message && level.lifetime === 1);
});

for (const level of levels) {
  test(`level ${level.code} can be finished`, () => {
    const keys = solve(level.text, level.lifetime);
    assert.ok(keys, 'no way to the ship');
    const played = start(level.text);
    let now = 0;
    for (const { key, frames } of [{ key: null, frames: 4 }, ...keys]) {
      if (key) played.press(key, now);
      for (let i = 0; i < frames; i++) played.update(now += FRAME);
    }
    for (let i = 0; i < 5 && played.state === PLAYING; i++) played.update(now += FRAME);
    assert.equal(played.state, WON);
  });
}

test('a tile vanishes a second after the last step on it, and takes whoever stays', () => {
  const level = start('[|;f]\n[|]\n[|;s]');
  let now = run(level, 0, 0.5);
  assert.equal(level.state, PLAYING);
  run(level, now, 0.6);
  assert.equal(level.state, LOST);
});

test('a yellow tile bears more than one step and fades only after the last', () => {
  const level = start('[|;f]\n[|;;;2]\n[|;s]');
  level.press('Up', 0);
  assert.equal(level.field(0, 1).durability, 1);
  run(level, 0, 0.1);
  assert.deepEqual(level.field(0, 1).tint, [255, 255, 255]);
  level.press('Down', 1);
  level.press('Up', 2);
  assert.equal(level.field(0, 1).durability, 0);
});

test('the player turns on the spot and walks forward or backward', () => {
  const level = start('[|;f]\n[|;s]\n[|]');
  assert.equal(level.hero.face, TOP);
  level.press('Left', 0);
  level.press('Left', 0);
  assert.equal(level.hero.face, BOTTOM);
  level.press('Down', 0);
  assert.equal(level.hero.y, 0);
});

test('a red tile is shut until the tile that names it is reached', () => {
  const level = start('[|;;A;;d]\n[|;s]\n[|;d|A]');
  level.press('Up', 0);
  assert.equal(level.hero.y, 1);
  level.press('Down', 0);
  run(level, 0, 0.05);
  assert.equal(level.field(0, 0).dangerous, false);
});

test('a violet tile sends the player to the tile it names, a tenth of a second later', () => {
  const level = start('[|;;B]\n[x]\n[|;t|B]\n[|;s]');
  level.press('Up', 0);
  run(level, 0, 0.05);
  assert.equal(level.hero.y, 2);
  run(level, 50000, 0.1);
  assert.equal(level.hero.y, 0);
});

// On level 5 the tile under the last three of the way up is open to the left, where there is nothing. The original
// closes with an error when the player walks that way (std::out_of_range from map::at).
test('on level 5 the step into nothing is refused', () => {
  const level = levels[4];
  const keys = solve(level.text, 1, (l) => l.hero.x === 3 && l.hero.y === 3 && l.hero.face === 3 && !l.teleporting
    && l.field(3, 3).active);
  assert.ok(keys, 'the tile cannot be reached');
  const played = start(level.text);
  let now = 0;
  for (const { key, frames } of [{ key: null, frames: 4 }, ...keys]) {
    if (key) played.press(key, now);
    for (let i = 0; i < frames; i++) played.update(now += FRAME);
  }
  assert.equal(played.field(2, 3), undefined);
  played.press('Up', now);
  assert.deepEqual([played.hero.x, played.hero.y, played.state], [3, 3, PLAYING]);
});
