// SPDX-License-Identifier: GPL-3.0-only
// The port against the original code, frame by frame: variables, lists, sprites, the whole screen and the SOUND calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { KEY } from '../public/src/game.js';
import { Lockstep, Host } from '../tools/m1/lockstep.mjs';
import { Original } from '../tools/m1/oracle.mjs';
import { hunter, randomPlayer, nearlyFullStave } from '../tools/m1/players.mjs';
import { neverRun } from '../tools/m1/coverage.mjs';

const LEVEL = 0x1d5c; const SC = 0x2d76; const BOMBS = 0x2d47;
const visited = [];

/** Runs `ticks` steps; `before(lockstep, ticksOnThisLevel)` may poke both memories. */
function play(ticks, player, { invincible = false, before } = {}) {
  const lockstep = new Lockstep();
  if (invincible) lockstep.makeInvincible();
  const seen = { top: 0, titles: 0, bombs: 0, sounds: 0 };
  let mode = 7;
  let level = 0;
  let since = 0;
  for (let i = 0; i < ticks; i++) {
    before?.(lockstep, since);
    seen.sounds += lockstep.step(player(lockstep)).sounds.length;
    since++;
    const now = lockstep.m[LEVEL];
    if (lockstep.original.vdu.mode !== mode) {
      mode = lockstep.original.vdu.mode;
      if (mode === 7) seen.titles++; // back to the title page: a game is over
    }
    if (now !== level) {
      level = now;
      since = 0;
    }
    seen.top = Math.max(seen.top, level);
    seen.bombs = Math.max(seen.bombs, lockstep.m[BOMBS]);
  }
  visited.push(lockstep.original.visited);
  return { lockstep, seen };
}

test('several games, played to the last life', () => {
  for (const seed of [1, 2, 3]) {
    const { seen } = play(8000, hunter(seed, 3));
    assert.ok(seen.titles > 0 && seen.sounds > 100, JSON.stringify(seen));
  }
});

test('random keys, with the pause and the sound switches', () => {
  const { lockstep } = play(12000, randomPlayer(5));
  assert.ok(lockstep.kinds.wait > 100);
});

test('through level 30 and beyond: the bomb slots stop at 11', () => {
  const { lockstep, seen } = play(30000, hunter(8, 3), {
    invincible: true,
    before: (l, since) => { if (since > 700 && l.m[LEVEL] > 0) l.poke(SC, l.m[SC] | 0x80); },
  });
  assert.ok(seen.top > 30, `level ${seen.top}`);
  assert.equal(seen.bombs, 22);
  assert.ok(lockstep.maxCycles > 0);
});

test('a turn of the game fits in one frame of a 2 MHz 6502', () => {
  const lockstep = new Lockstep();
  lockstep.makeInvincible();
  const player = hunter(4, 3);
  let worst = 0;
  for (let i = 0; i < 6000; i++) {
    const level = lockstep.m[LEVEL];
    const cycles = lockstep.original.cycles;
    const { kind } = lockstep.step(player(lockstep));
    if (kind === 'vsync' && level === lockstep.m[LEVEL]) worst = Math.max(worst, lockstep.original.cycles - cycles);
  }
  assert.ok(worst > 5000 && worst < 20000, String(worst));
});

test('complete staves: the reward of each level, the four staves of every fourth one', () => {
  const { seen } = play(30000, hunter(11, 3), { invincible: true, before: (l, since) => { if (since === 300) nearlyFullStave(l); } });
  assert.ok(seen.top >= 9, `level ${seen.top}`);
});

test('a high score: the name is typed, and the next game does not beat it', () => {
  let poked = false;
  const { lockstep, seen } = play(30000, hunter(11, 3), {
    before: (l) => { if (!poked && l.m[LEVEL] === 1 && l.ticks > 500) { l.poke(0x2d78, 0x31); poked = true; } },
  });
  assert.ok(seen.titles > 0);
  assert.equal(lockstep.m[0x15c7], 0x31);
  assert.equal(Buffer.from(lockstep.m.slice(0x16b4, 0x16bd)).toString(), 'ace pilo\r');
});

test('what the runs above never executed is dead code, plus five instructions that need states they cannot reach', () => {
  const left = neverRun(visited).filter((i) => !/\.bin$/.test(i.file)).map((i) => i.addr.toString(16));
  assert.deepEqual(left, [
    '1461', '1463', '1465', // the muted OSWORD: the oracle stands in for the operating system, which calls it
    '153a', // a life icon past the end of its page
    '1828', '182b', '182e', // a score equal to the high score in its upper byte
    '2129', '2134', // a note or shape pointer crossing a page
    '21de', '21df', // padding
    '2619', // filler
    '297b', // after a JMP
    '2bc0', '2bc2', '2bc4', '2bc6', '2bc8', '2bca', '2bcc', '2bce', '2bd1', '2bd3', '2bd4', '2bd6', '2bd7', '2bd9', '2bdb', '2bdd', '2bdf', // after a JMP
  ]);
});

/** The original alone, never hit, each level completed after a while. Returns the level it dies on, or the last one reached. */
function survive(fix) {
  const host = new Host();
  const original = new Original(host, { fix });
  original.m[0x2238] = 0x60;
  host.keys = new Set([KEY.start]);
  let level = 0;
  let since = 0;
  try {
    while (original.m[LEVEL] < 40) {
      original.tick();
      host.log.length = 0;
      if (original.m[LEVEL] !== level) { level = original.m[LEVEL]; since = 0; }
      if (++since > 600) original.m[SC] |= 0x80;
    }
  } catch {
    return { crashed: true, level: original.m[LEVEL] };
  }
  return { crashed: false, level: original.m[LEVEL] };
}

test('the one change is needed: without it the original crashes in level 22', () => {
  assert.deepEqual(survive(false), { crashed: true, level: 22 });
  assert.deepEqual(survive(true), { crashed: false, level: 40 });
});
