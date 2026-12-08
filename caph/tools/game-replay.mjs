// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Input-replay parity: runs a game script through public/src/game.mjs and compares its per-frame trace with the
// original's (trace.jsonl written by tools/oracle/run-game.sh), line by line.
//   node tools/game-replay.mjs <script.txt> <original-trace.jsonl> [--write js-trace.jsonl]

import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { runScript } from "./game-core.mjs";
import { parseMapList } from "../public/src/maps.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export function loadMaps(dir = join(ROOT, "public/maps")) {
  const list = parseMapList(readFileSync(join(dir, "maps.list"), "utf8"));
  const mapTexts = {};
  for (const name of readdirSync(dir)) if (name.endsWith(".map")) mapTexts[name] = readFileSync(join(dir, name), "utf8");
  return { list, mapTexts };
}

// A "dump" line of the original also carries every point ("o"); the summary before it is what both sides write.
export const summaryOf = (line) => line.replace(/,"o":\[.*\]\}$/, "}");

export function compareTraces(jsLines, nativeLines) {
  nativeLines = nativeLines.map(summaryOf);
  const n = Math.max(jsLines.length, nativeLines.length);
  let first = -1;
  let equal = 0;
  for (let i = 0; i < n; i++) {
    if (jsLines[i] === nativeLines[i]) equal++;
    else if (first < 0) first = i;
  }
  return { lines: n, jsLines: jsLines.length, nativeLines: nativeLines.length, equal, firstDifference: first };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [script, native, flag, out] = process.argv.slice(2);
  const { lines } = runScript(readFileSync(script, "utf8"), loadMaps());
  if (flag === "--write") writeFileSync(out, lines.join("\n") + "\n");
  const nat = readFileSync(native, "utf8").split("\n").filter(Boolean);
  const r = compareTraces(lines, nat);
  console.log(JSON.stringify(r));
  if (r.firstDifference >= 0) {
    console.log("js:     " + lines[r.firstDifference]);
    console.log("native: " + nat[r.firstDifference].slice(0, 300));
    process.exitCode = 1;
  }
}
