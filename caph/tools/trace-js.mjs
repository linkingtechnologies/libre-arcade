// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Runs a scenario (the text format of tools/oracle/harness.c) on the JavaScript engine and produces the same trace
// lines as the native harness: same object identities, same events, same state hash, same hexadecimal float bits.
// The recorder itself is tools/trace-core.mjs (shared with the diagnostic page); this adds reading maps from disk.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runScenarioText } from "./trace-core.mjs";

export function runScenario(text, { mapsDir, instrumented = true } = {}) {
  return runScenarioText(text, { instrumented, readMap: (name) => readFileSync(join(mapsDir, name), "latin1") });
}
