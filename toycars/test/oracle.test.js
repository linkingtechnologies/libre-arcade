// The port against the original: the same keys and the same pictures, every recorded number equal bit for bit, and
// the same sounds asked for with the same places, pitches and volumes.
// The recordings are the short ones made by tools/fixtures.mjs from runs of the compiled original (tools/oracle).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { M } from '../public/src/math.js';
import { forgetCars } from '../public/src/track.js';
import { FUNCTIONS, replay, useOwnMath } from '../tools/replay.mjs';
import { SCENARIOS } from '../tools/scenarios.mjs';
import { checkPicture, checkSetup, hear } from '../tools/sound.mjs';

/** Where the original's library and this JavaScript's differ, answer as the original did. */
function answerAs(recorded) {
  useOwnMath();
  const table = new Map(recorded.map(([f, a, b, result]) => [`${f} ${a} ${b}`, Number(result)]));
  const exact = (v) => (Object.is(v, -0) ? '-0' : String(v));
  FUNCTIONS.forEach((name, f) => {
    const own = Math[name];
    M[name] = (a, b) => table.get(`${f} ${exact(a)} ${exact(b ?? 0)}`) ?? own(a, b);
  });
  forgetCars();
}

for (const scenario of SCENARIOS) {
  test(`${scenario.name}: ${scenario.mode} on ${scenario.track} goes as in the original`, () => {
    const path = new URL(`./fixtures/${scenario.name}.json.gz`, import.meta.url);
    const { pictures, math, lines, sound } = JSON.parse(gunzipSync(readFileSync(path)));
    answerAs(math);
    let heard = checkSetup(sound.setup);
    let compared = 0;
    const result = replay(scenario, lines, undefined, (n, game) => {
      const calls = sound.pictures[n];
      // Every picture where the original starts a sound is kept: in the others the port must start none.
      if (!calls) heard ??= game.sounds.length ? `picture ${n}: a sound of the port only` : null;
      else {
        const picture = checkPicture(game, calls);
        compared += picture.values;
        heard ??= picture.failure && `picture ${n}: ${picture.failure}`;
      }
    }, hear);
    useOwnMath();
    assert.equal(result.failure, null);
    assert.equal(heard, null);
    assert.ok(compared > 100, 'no sound was compared');
    assert.equal(result.pictures, pictures);
  });
}
