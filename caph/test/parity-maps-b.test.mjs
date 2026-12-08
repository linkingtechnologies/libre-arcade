// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Parity of the historical levels, 1024 ticks each from the moment the level is loaded (levels 12 to 17).

import test from "node:test";
import { parityTests } from "./parity-lib.mjs";

parityTests(test, ["map-12-wind", "map-13-roll", "map-14-tube", "map-15-car", "map-16-temple", "map-17-loop2"]);
