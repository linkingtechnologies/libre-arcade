// The port against the original: the pictures and the sound calls of the original were recorded by tools/compare.mjs
// (--record) and are played again here. The page draws only what changes, and so does this.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assets, hashPixels, parseScript, replay } from '../tools/replay.mjs';

const recorded = JSON.parse(readFileSync(new URL('fixtures/oracle.json', import.meta.url), 'utf8'));
const data = await assets();

test('the recording covers the whole game, the menu, the credits, losing and every level', () => {
  const names = recorded.map((r) => r.name);
  for (const name of ['whole-game', 'menu', 'credits', 'lose-and-leave']) assert.ok(names.includes(name), name);
  for (let level = 1; level <= 7; level++) assert.ok(names.includes(`level-${level}-random-1`), `level ${level}`);
});

for (const { name, script, end, hashes, sounds } of recorded) {
  test(`${name}: the same pictures and sound calls as the original`, () => {
    const theirs = hashes.flatMap(([hash, count]) => Array(count).fill(hash));
    let hash = '';
    let played = 0;
    const ours = replay(data, parseScript(script), end, {
      lazy: true,
      frame: (n, screen, drawn) => {
        if (drawn) hash = hashPixels(screen.pixels);
        played++;
        if (hash !== theirs[n]) assert.fail(`picture ${n} differs`);
      },
    });
    assert.equal(played, theirs.length);
    assert.deepEqual(ours, sounds);
  });
}
