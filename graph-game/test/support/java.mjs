// SPDX-License-Identifier: GPL-3.0-or-later
// Compiles the recovered Java sources (untouched, into .cache/) together with
// the oracle harness, and runs it. Needs a JDK 11 or newer: set JAVA_HOME, or
// have javac on the PATH.

import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const source = join(root, "reference", "graphg-1.1a", "src", "kryshen");
const classes = join(root, ".cache", "classes");

const tool = (name) => (process.env.JAVA_HOME ? join(process.env.JAVA_HOME, "bin", name) : name);

// The java that belongs to the javac found, not whichever comes first on PATH.
function javaLauncher() {
  if (process.env.JAVA_HOME) return tool("java");
  const which = process.platform === "win32" ? "where.exe" : "which";
  const javac = execFileSync(which, ["javac"], { encoding: "utf8" }).split(/\r?\n/)[0];
  return join(dirname(javac), "java");
}

export function compileOracle() {
  rmSync(classes, { recursive: true, force: true });
  mkdirSync(classes, { recursive: true });
  const files = ["graphg", "util"].flatMap((pkg) =>
    readdirSync(join(source, pkg)).map((name) => join(source, pkg, name)),
  );
  files.push(join(root, "test", "oracle", "OracleHarness.java"));
  execFileSync(tool("javac"), ["-nowarn", "-encoding", "ISO-8859-1", "-d", classes, ...files], {
    stdio: ["ignore", "inherit", "pipe"],
  });
}

export function runOracle(...args) {
  const output = execFileSync(
    javaLauncher(),
    [
      "-Djava.awt.headless=true",
      "--add-opens",
      "java.base/java.lang=ALL-UNNAMED",
      "-cp",
      classes,
      "kryshen.graphg.OracleHarness",
      ...args.map(String),
    ],
    { encoding: "utf8", maxBuffer: 1024 * 1024 * 1024 },
  );
  return output.split("\n").filter((line) => line.startsWith("{")).map((line) => JSON.parse(line));
}
