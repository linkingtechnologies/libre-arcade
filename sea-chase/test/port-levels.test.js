// The port against the cartridge, frame by frame: scripted runs into what random play never reaches. The
// script steers both sides alike (it moves the submarine and switches off collisions).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lockstep } from '../tools/lockstep.mjs';
import { scenarios } from '../tools/lib/scenarios.mjs';

const REACHES = {
  victory: { 'level done': 9, 'ship hit': 9, 'extra submarine': 1, 'message screen': 9 },
  missed: { 'missile fired': 3, 'message screen': 3 },
  drones: { 'drone destroyed': 3, 'out of fuel': 1 },
  timeout: { title: 2, 'level done': 0 },
};

for (const [name, expected] of Object.entries(REACHES)) {
  test(`${name}: matches the original all the way`, () => {
    const { seed, steps } = scenarios[name];
    const result = lockstep(steps, { seed });
    assert.deepEqual(result.found, [], `frame ${result.frames}`);
    for (const [event, times] of Object.entries(expected)) {
      assert.ok((result.events[event] ?? 0) >= times, `${event}: ${result.events[event] ?? 0}`);
    }
  });
}
