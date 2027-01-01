// SPDX-License-Identifier: GPL-3.0-or-later
//
// Builds xtbot from reference/xtbot/ with xtbot_oracle.c and compares what it
// rates and chooses with the port.
//
//   node tests/oracle/xtbot.mjs            compare many boards and games
//   node tests/oracle/xtbot.mjs --write    rewrite the test fixtures instead
//
// Needs gcc (on Windows: gcc inside WSL).

import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { compareXtbot } from "../xtbot_replay.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const reference = join(here, "../../reference/xtbot");
const work = mkdtempSync(join(tmpdir(), "xtbot-oracle-"));

function run(command, args) {
  const [file, all] = process.platform === "win32"
    ? ["wsl.exe", ["--cd", work, "--", command, ...args]]
    : [command, args];
  const result = spawnSync(file, all, { cwd: work, encoding: "utf8", maxBuffer: 1 << 30 });
  if (result.status !== 0) throw new Error(`${command} failed: ${result.stderr}`);
  return result.stdout;
}

try {
  for (const name of ["xtbot.c", "xtbot.h", "decide.c", "decide.h"]) {
    copyFileSync(join(reference, name), join(work, name));
  }
  copyFileSync(join(here, "xtbot_oracle.c"), join(work, "xtbot_oracle.c"));
  const flags = ["-O3", "-D__USE_FIXED_PROTOTYPES__", "-w", "-c"];
  run("gcc", [...flags, "-Dmain=xtbot_main", "xtbot.c"]);
  run("gcc", [...flags, "decide.c", "xtbot_oracle.c"]);
  run("gcc", ["-o", "xtbot_oracle", "-Wl,--wrap=my_rand", "xtbot.o", "decide.o", "xtbot_oracle.o"]);

  const write = process.argv.includes("--write");
  const sizes = write ? ["1996", "200", "3", "700"] : ["7", "20000", "20", "3000"];
  const output = run("./xtbot_oracle", sizes);
  if (write) {
    writeFileSync(join(here, "../fixtures/xtbot.json"), output);
    console.log("Wrote tests/fixtures/xtbot.json");
  }
  const { differences, ...counts } = compareXtbot(JSON.parse(output));
  console.log(counts, `${differences.length} differences`);
  if (differences.length) {
    console.log(differences.slice(0, 20));
    process.exitCode = 1;
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
