// SPDX-License-Identifier: GPL-3.0-or-later
//
// Builds an original with a harness and runs it. Needs gcc (on Windows: gcc
// inside WSL).

import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";

function run(cwd, command, args) {
  const [file, all] = process.platform === "win32"
    ? ["wsl.exe", ["--cd", cwd, "--", command, ...args]]
    : [command, args];
  const result = spawnSync(file, all, { cwd, encoding: "utf8", maxBuffer: 1 << 30 });
  if (result.status !== 0) throw new Error(`${command} failed (${result.status ?? result.signal}): ${result.stderr}`);
  return result.stdout;
}

// copy: files to put in the build folder; write: { name: text } to make there;
// build: one argument list for gcc (or g++ if compiler says so). Returns what
// the program prints. Its input goes in a file named as its first argument: large
// amounts do not get through wsl.exe's standard input.
export function buildAndRun({ copy = [], write = {}, build, compiler = "gcc", input = "" }) {
  const work = mkdtempSync(join(tmpdir(), "netris-ai-"));
  try {
    for (const path of copy) copyFileSync(path, join(work, basename(path)));
    for (const [name, text] of Object.entries(write)) {
      mkdirSync(dirname(join(work, name)), { recursive: true });
      writeFileSync(join(work, name), text);
    }
    writeFileSync(join(work, "input.txt"), input);
    run(work, compiler, [...build, "-o", "oracle"]);
    return run(work, "./oracle", ["input.txt"]);
  } finally {
    // Windows may keep the folder a moment after wsl.exe has ended.
    try {
      rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
    } catch {
      console.warn(`left behind: ${work}`);
    }
  }
}
