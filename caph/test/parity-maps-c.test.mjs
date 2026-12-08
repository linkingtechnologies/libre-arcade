// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Parity of the historical levels, 1024 ticks each from the moment the level is loaded (levels 18 to 25).

import test from "node:test";
import { parityTests } from "./parity-lib.mjs";

parityTests(test, ["map-18-cave2", "map-19-door", "map-20-winter", "map-21-fire", "map-22-infinity", "map-23-supermassive", "map-24-tech", "map-25-downfall"]);
