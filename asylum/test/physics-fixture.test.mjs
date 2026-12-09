// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Physics fixtures: the keys of the M0 scenarios replayed in the engine's frame loop from
// the start of Ego, the player's state after each frame equal to the shipped game's (tools/m3/physics-fixture.mjs).
// physics-ego is the M0 jump table: a short tap, a held jump, walks and taps, a walk back.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runFixture } from '../tools/m3/physics-fixture.mjs';

for (const id of ['physics-ego', 'tour-ego']) {
  test(`${id}: xpos, ypos, hvec, vvec, falling and plface equal the original's on every frame`, () => {
    const r = runFixture(id);
    assert.equal(r.firstBad, null, JSON.stringify(r.firstBad));
    assert.equal(r.equalFrames, r.compared);
    assert.ok(r.compared >= 1000, `${r.compared} frames`);
  });
}
