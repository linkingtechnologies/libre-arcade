// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// World fixtures (M4): the keys of the recorded scenarios replayed in the engine's whole
// frame loop from the start of a zone; after every frame the object table, the projectile table, the bullet table, the
// random seed and the player's columns equal the shipped game's (tools/m4/world-fixture.mjs).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runWorldFixture } from '../tools/m4/world-fixture.mjs';

for (const [id, min] of [['physics-ego', 1500], ['tour-ego', 800], ['psyche', 500], ['id', 500]]) {
  test(`${id}: objects, projectiles, bullets, seed and player equal the original's on every frame`, { timeout: 300000 }, () => {
    const r = runWorldFixture(id);
    assert.equal(r.firstBad, null, JSON.stringify(r.firstBad));
    assert.equal(r.equalFrames, r.compared);
    assert.ok(r.compared >= min, `${r.compared} frames`);
  });
}
