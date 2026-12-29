// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Plays every scenario in the port and in the original C program, and compares
// every drawing call and the state after every step.
//
//   node tools/compare.mjs [--write-fixtures] [scenario...]
//
// The oracle is built with tools/oracle/build.sh. XONIX_ORACLE is its path
// (default /tmp/xonix-oracle), as seen by Linux; on Windows it is run in WSL,
// in the distribution XONIX_WSL (default Debian).

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCENARIOS, makeGif, makeScript, testPixel, traceOf } from "./scripts.mjs";

const oracle = process.env.XONIX_ORACLE ?? "/tmp/xonix-oracle";
const windows = process.platform === "win32";
const linuxPath = (p) => (windows ? p.replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`).replaceAll("\\", "/") : p);

const gifDir = mkdtempSync(join(tmpdir(), "xonix-gif-"));
writeFileSync(join(gifDir, "a.gif"), makeGif(320, 200, testPixel));

function original(script, { seed, gif }) {
  const env = [`XONIX_SEED=${seed}`];
  if (gif) env.push("XONIX_USEGIF=1", `XONIX_GIFDIR=${linuxPath(gifDir)}`);
  const command = windows ? "wsl" : "env";
  const args = windows ? ["-d", process.env.XONIX_WSL ?? "Debian", "--", "env", ...env, oracle] : [...env, oracle];
  const result = spawnSync(command, args, { input: `${script.join("\n")}\n`, encoding: "utf8", maxBuffer: 1 << 29 });
  if (result.status !== 0) throw new Error(`oracle failed (${result.status}): ${result.stderr}`);
  return result.stdout.split("\n").filter(Boolean);
}

const wanted = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const fixtures = {};
let failed = 0;
for (const scenario of SCENARIOS.filter((s) => !wanted.length || wanted.includes(s.name))) {
  const script = makeScript(scenario);
  const ours = traceOf(script, scenario);
  const theirs = original(script, scenario);
  let i = 0;
  while (i < ours.length && i < theirs.length && ours[i] === theirs[i]) i++;
  const states = theirs.filter((l) => l.startsWith("ST "));
  const count = (pattern) => theirs.filter((l) => pattern.test(l)).length;
  const summary =
    `${script.length} commands, ${states.length} steps, ${theirs.length} lines, ` +
    `levels done ${count(/^S \w+ \d+ \d+ Next Level$/)}, game overs ${count(/^S \w+ \d+ \d+ Game Over$/)}`;
  if (i === ours.length && i === theirs.length) {
    console.log(`same      ${scenario.name}: ${summary}`);
    fixtures[scenario.name] = {
      lines: theirs.length,
      sha256: createHash("sha256").update(theirs.join("\n")).digest("hex"),
      script: createHash("sha256").update(script.join("\n")).digest("hex"),
    };
  } else {
    failed++;
    console.log(`DIFFERENT ${scenario.name} at line ${i}: ${summary}`);
    for (let j = Math.max(0, i - 6); j < i + 4; j++)
      console.log(`  ${j === i ? ">" : " "} C:  ${(theirs[j] ?? "").slice(0, 190)}\n     JS: ${(ours[j] ?? "").slice(0, 190)}`);
  }
}
rmSync(gifDir, { recursive: true, force: true });
if (process.argv.includes("--write-fixtures") && !failed && !wanted.length)
  writeFileSync(new URL("../test/fixtures/oracle-traces.json", import.meta.url), `${JSON.stringify(fixtures, null, 1)}\n`);
process.exit(failed ? 1 : 0);
