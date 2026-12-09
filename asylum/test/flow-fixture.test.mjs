// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Zone-flow fixtures (M5): the whole run (prelude, options, zone choice, a game, the pause menu,
// deaths, the high scores) driven by the same key presses in the engine and in the shipped program on the ARM2 oracle. After
// every display flip the picture on show and the screens' state are equal, and the files written (settings, Id permit, score
// tables) are byte-equal (tools/m5/flow-fixture.mjs).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runScenario, allFiles } from '../tools/m5/flow-fixture.mjs';

const files = allFiles();

for (const [name, min] of [
  ['menus', 60], ['play', 1900], ['scores', 1900], ['badscores', 1900], ['noscore', 1600],
  ['neuron', 300], ['zonedone', 450], ['zones', 400], ['idzone', 200], ['cheat', 300], ['noarm3', 25], ['fight', 1500], ['fight8', 1500],
]) {
  test(`${name}: every flip's picture and state, and the files written, equal the original's`, { timeout: 600000 }, () => {
    const r = runScenario(name, { files });
    assert.equal(r.oracleError, null);
    assert.equal(r.oracleStatus, 'OS_Exit');
    assert.deepEqual(r.firstDiffs, []);
    assert.equal(r.differing, 0);
    assert.ok(r.filesEqual, JSON.stringify(r.filesDiffer));
    assert.deepEqual(r.soundDiffs, [], 'the calls to the sound system');
    assert.equal(r.soundCalls, r.soundCallsOriginal);
    assert.ok(r.cliEqual, 'the OS commands');
    assert.ok(r.flipsCompared >= min, `${r.flipsCompared} flips`);
  });
}
