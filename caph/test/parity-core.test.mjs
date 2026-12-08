// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Parity of the isolated physics scenarios (scenarios/*.json, tools/scenarios.mjs), and determinism.

import assert from "node:assert/strict";
import test from "node:test";
import { parityTests, runJs } from "./parity-lib.mjs";

parityTests(test, [
  "01-free-fall", "02-floor-collision", "03-slide-friction", "04-solid-collision", "05-rotation",
  "06-distance-constraints", "07-rope-deformation", "08-rope-breakage", "08b-rope-wire-joints", "09-bendable",
  "10-polygon-construction", "11-multiple-interacting", "12-delete-and-restart", "13-game-frames", "14-rand-probe",
  "15-degenerate-point",
]);

test("determinism: two runs of the same scenario give the same trace", () => {
  for (const name of ["08-rope-breakage", "11-multiple-interacting", "13-game-frames"]) {
    assert.deepEqual(runJs(name), runJs(name), name);
  }
});
