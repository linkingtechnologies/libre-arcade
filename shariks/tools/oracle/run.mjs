// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

// Compiles the frozen Java original, replays seeded games in it and in the
// port, and compares every frame bit for bit. With --record it writes the
// per-game digests that `npm test` checks without needing Java.
//
// JAVA and JAVAC override the executables (a JDK 9 or later is expected).

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { play } from "../../test/trace.mjs";
import { GAMES } from "../../test/games.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const source = join(root, "reference", "shariks-0.3.0-src", "src", "com", "games1729");
const out = join(tmpdir(), "shariks-oracle");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const sources = ["shariks", "util"].flatMap((pkg) =>
  readdirSync(join(source, pkg)).filter((n) => n.endsWith(".java") && n !== "Applet.java")
    .map((n) => join(source, pkg, n)));
execFileSync(process.env.JAVAC ?? "javac",
  ["--release", "8", "-encoding", "ISO-8859-1", "-nowarn", "-d", out, ...sources,
    join(root, "tools", "oracle", "Oracle.java")], { stdio: "inherit" });

const digests = [];
let failures = 0;
for (const setup of GAMES) {
  const port = play(setup);
  const java = execFileSync(process.env.JAVA ?? "java",
    ["-Djava.awt.headless=true", "--add-opens", "java.base/java.lang=ALL-UNNAMED",
      "-cp", out, "com.games1729.shariks.Oracle"],
    { input: port.script, maxBuffer: 1 << 28, encoding: "utf8" }).trim().split(/\r?\n/);
  let bad = -1;
  for (let i = 0; i < Math.max(java.length, port.lines.length) && bad < 0; i++) {
    if (java[i] !== port.lines[i]) bad = i;
  }
  const state = port.lines.at(-1).split("|")[0];
  console.log(`seed ${setup.seed} players ${setup.players}: ${port.lines.length} frames, `
    + `final state ${state}, ${bad < 0 ? "identical" : `DIFFERS at frame ${bad}`}`);
  if (bad >= 0) failures++;
  digests.push({
    ...setup,
    ran: port.lines.length,
    state: Number(state),
    sha256: createHash("sha256").update(java.join("\n")).digest("hex"),
  });
}
if (failures) process.exit(1);
if (process.argv.includes("--record")) {
  writeFileSync(join(root, "test", "oracle-digests.json"), JSON.stringify(digests, null, 2) + "\n");
}
