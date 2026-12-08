// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Parity of the historical levels, 1024 ticks each from the moment the level is loaded (levels 1 to 11).

import test from "node:test";
import { parityTests } from "./parity-lib.mjs";

parityTests(test, ["map-01-start", "map-02-move", "map-03-wall", "map-04-push", "map-05-tear", "map-06-up", "map-07-jump", "map-08-loop", "map-09-wire", "map-10-cave", "map-11-bend"]);
