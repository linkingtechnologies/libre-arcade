#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Compares the page's game with the original program, screen update by screen update.
//
//   node tools/oracle.mjs [scenario ...]       compare (all scenarios by default)
//   node tools/oracle.mjs record               compare, then write test/fixtures.json from the original's logs
//
// MARRY_ORACLE: the program built by tools/oracle/build.sh (run through WSL on Windows).

import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { decodePng } from "../public/src/png.mjs";
import { SCENARIOS } from "./scenarios.mjs";
import { CARDSETS, digest, runScript } from "./virtual.mjs";

const wsl = process.platform === "win32";
const oracle = process.env.MARRY_ORACLE ?? "$HOME/.cache/marryampic-oracle/marryampic-oracle";
const root = fileURLToPath(new URL("..", import.meta.url));
const run = join(tmpdir(), "marryampic-oracle-run");
const shellPath = (path) => (wsl ? path.replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`).replaceAll("\\", "/") : path);

async function decodeFor(source, target) {
  const png = await decodePng(new Uint8Array(await readFile(source)));
  const bytes = await readFile(source);
  const head = Buffer.from(new Uint32Array([png.w, png.h, bytes[25] === 6 ? 1 : 0]).buffer);
  await writeFile(`${target}.rgba`, Buffer.concat([head, Buffer.from(png.data.buffer)]));
  await writeFile(target, "");
}

async function prepare() {
  await rm(run, { recursive: true, force: true });
  await mkdir(join(run, "datas"), { recursive: true });
  for (const name of ["SmallNeon.png", "NeonFont.png"]) await decodeFor(join(root, "public/datas", name), join(run, "datas", name));
  for (const name of CARDSETS) {
    const from = join(root, "public/cards", name);
    const to = join(run, "cards", name);
    await mkdir(to, { recursive: true });
    for (const file of await readdir(from)) {
      if (file.endsWith(".png")) await decodeFor(join(from, file), join(to, file));
      else await cp(join(from, file), join(to, file));
    }
  }
}

const line = (e) => (e.kind === "down" ? `${e.t} down ${e.x} ${e.y} ${e.button}` : e.kind === "move" ? `${e.t} move ${e.x} ${e.y}`
  : e.kind === "key" ? `${e.t} key ${e.key === "Escape" ? 27 : e.key === " " ? 32 : e.key === "f" ? 102 : e.char} ${e.char}` : `${e.t} quit`);

async function original(script, setup, args = "") {
  const s = { players: 1, onlySound: false, keepSound: true, preview: 5, fullscreen: false, ...setup };
  await writeFile(join(run, ".marryampic2_prefs"), [s.onlySound, s.keepSound, s.preview, s.fullscreen, s.players].map(Number).join("\n") + "\n?\n?\n?\n?\n");
  // The original always starts on the first card set: choose another one with clicks on the set's line.
  await writeFile(join(run, "script.txt"), [...script.map(line), "end 3600000", ""].join("\n"));
  const command = `cd '${shellPath(run)}' && HOME="$PWD" LANG=C "${oracle}" script.txt ${args}`;
  const out = wsl ? execFileSync("wsl", ["-e", "sh", "-c", command], { maxBuffer: 1 << 28 }) : execFileSync("sh", ["-c", command], { maxBuffer: 1 << 28 });
  return out.toString().split("\n").filter((l) => /^\d+ (U|P|END)/.test(l));
}

// The set is chosen on the setup screen by both programs: clicks on its line before the scenario starts.
function choose(scenario) {
  const clicks = Array.from({ length: scenario.setup.cardset ?? 0 }, (_, i) => ({ t: 60 + i * 40, kind: "down", x: 320, y: 256, button: 1 }));
  if (clicks.length) clicks.unshift({ t: 20, kind: "move", x: 320, y: 256 });
  return { ...scenario, events: [...clicks, ...scenario.events], setup: { ...scenario.setup, cardset: 0 } };
}

async function compare(name, build) {
  const scenario = choose(build());
  const ours = await runScript(scenario);
  const theirs = await original(ours.script, scenario.setup);
  let i = 0;
  while (i < theirs.length && theirs[i] === ours.log[i]) i++;
  const same = i === theirs.length && i === ours.log.length;
  console.log(`${same ? "same" : "DIFF"}  ${name}: ${theirs.length} original lines, ${ours.log.length} ours, ${ours.script.length} events${same ? "" : `, first difference at ${i}: "${theirs[i]}" / "${ours.log[i]}"`}`);
  if (!same && process.env.MARRY_DUMP) {
    await writeFile(join(run, "original.log"), theirs.join("\n"));
    await writeFile(join(run, "ours.log"), ours.log.join("\n"));
    const update = theirs.slice(0, i).filter((l) => l.includes(" U ")).length;
    await original(ours.script, scenario.setup, `${update} original.rgb`);
    await runScript({ ...scenario, events: ours.script, bot: null, onUpdate: (screen, at) => {
      if (at === i) void writeFile(join(run, "ours.rgb"), screen.data.filter((_, k) => k % 4 !== 3));
    } });
    console.log(`pictures written in ${run}: original.rgb, ours.rgb`);
  }
  return { same, fixture: { name, events: ours.script, setup: scenario.setup, lines: theirs.length, sha256: digest(theirs) } };
}

const args = process.argv.slice(2);
const record = args[0] === "record";
const wanted = record ? args.slice(1) : args;
await prepare();
const fixtures = [];
let failed = 0;
for (const [name, build] of SCENARIOS) {
  if (wanted.length && !wanted.includes(name)) continue;
  const result = await compare(name, build);
  if (result.same) fixtures.push(result.fixture);
  else failed++;
}
if (record && !failed && !wanted.length) await writeFile(join(root, "test/fixtures.json"), `${JSON.stringify(fixtures)}\n`);
process.exitCode = failed ? 1 : 0;
