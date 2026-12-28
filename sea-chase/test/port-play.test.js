// The port against the cartridge, frame by frame: ordinary play.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lockstep } from '../tools/lockstep.mjs';
import { scenarios } from '../tools/lib/scenarios.mjs';

for (const name of ['opening', 'attract', 'menu', 'wander1', 'wander2', 'wander3']) {
  test(`${name}: variables, memory, sound registers and picture match the original`, () => {
    const { seed, steps } = scenarios[name];
    const result = lockstep(steps, { seed });
    assert.deepEqual(result.found, [], `frame ${result.frames}`);
    assert.ok(result.pictures > result.frames * 0.9, 'most frames have their picture compared');
  });
}
