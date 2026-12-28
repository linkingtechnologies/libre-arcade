// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

// Differential test against the original routines.
//
//   node tools/oracle/run.mjs [seeds] [roundsPerSeed] [--fixture]
//
// Needs Inform 6.31 and dfrotz. On Windows they are run through WSL. Their
// paths inside that shell come from SCOPA_INFORM and SCOPA_DFROTZ.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { harnessSource } from "./build.mjs";
import { trace } from "./trace.mjs";

const windows = process.platform === "win32";
const inform = process.env.SCOPA_INFORM ?? "$HOME/scopa-m0/inform631";
const dfrotz = process.env.SCOPA_DFROTZ ?? "$HOME/scopa-m0/root/usr/games/dfrotz";
const out = fileURLToPath(new URL("out/", import.meta.url));
const shellPath = windows ? out.replace(/^(\w):/, (_, d) => `/mnt/${d.toLowerCase()}`).replaceAll("\\", "/") : out;

function shell(script) {
  const [command, args] = windows ? ["wsl.exe", ["-e", "sh", "-c", script]] : ["sh", ["-c", script]];
  return execFileSync(command, args, { encoding: "utf8", maxBuffer: 1 << 29 });
}

const [seeds = 20, rounds = 50] = process.argv.slice(2).filter((a) => !a.startsWith("-")).map(Number);
await mkdir(out, { recursive: true });
await writeFile(`${out}harness.inf`, await harnessSource());
console.log(shell(`cd '${shellPath}' && "${inform}" -v5 harness.inf harness.z5`).trim());

const total = {};
let tokens = 0;
const fixture = [];
for (let seed = 1; seed <= seeds; seed++) {
  const { input, output, stats } = trace(seed, rounds);
  await writeFile(`${out}input.txt`, input.map((n) => `=${n}\n`).join(""));
  const raw = shell(`cd '${shellPath}' && "${dfrotz}" -m -p -q -w 200 harness.z5 < input.txt`);
  const got = raw.slice(raw.search(/(^|\s)[HC] /)).replace(/^=\d+\r?$/gm, "").split(/\s+/).filter(Boolean).slice(0, output.length);
  const at = output.findIndex((token, i) => got[i] !== token);
  if (at >= 0) {
    console.error(`seed ${seed}: first difference at token ${at}`);
    console.error(`  original: ${got.slice(Math.max(0, at - 12), at + 8).join(" ")}`);
    console.error(`  port:     ${output.slice(Math.max(0, at - 12), at + 8).join(" ")}`);
    process.exit(1);
  }
  tokens += output.length;
  for (const [key, n] of Object.entries(stats)) total[key] = (total[key] ?? 0) + n;
  if (seed <= 3) {
    // The digest is taken over the original's tokens, not the port's.
    fixture.push({ seed, rounds, tokens: got.length, sha256: createHash("sha256").update(got.join(" ")).digest("hex") });
  }
  process.stdout.write(".");
}
console.log(`\nidentical: ${tokens} tokens`, total);

if (process.argv.includes("--fixture")) {
  const file = new URL("../../test/oracle-fixture.json", import.meta.url);
  await writeFile(file, `${JSON.stringify(fixture, null, 2)}\n`);
  console.log("fixture written");
}
