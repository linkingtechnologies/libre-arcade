// SPDX-License-Identifier: GPL-3.0-or-later
//
// Builds xtbot's own make_simkeys() and copyup(), cut out of
// reference/xtbot/xtbot.c as they are, and compares the waits they put between
// the keys with public/src/pace.js.
//
//   node tests/oracle/pace.mjs            compare many cases
//   node tests/oracle/pace.mjs --write    rewrite the test fixtures instead
//
// Needs gcc (on Windows: gcc inside WSL).

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildAndRun } from "./gcc.mjs";
import { paceCases, paceDifferences } from "../pace_cases.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const source = readFileSync(`${here}../../reference/xtbot/xtbot.c`, "utf8");

function cut(from, to) {
  const start = source.indexOf(from);
  const end = source.indexOf(to, start);
  if (start < 0 || end < 0) throw new Error(`not found in xtbot.c: ${from}`);
  return source.slice(start, end);
}

// The harness feeds my_rand() from the input and prints the string xtbot would
// type: k rotate, l right, j left, space drop, * wait.
const program = `
#include <stdio.h>
#include <string.h>
#define EMPTY 255
static unsigned char pit[20][10];
static char simkeys[200], *sk = NULL;
static unsigned int numbers[64];
static int taken;
static unsigned int my_rand(void) { return numbers[taken++]; }
${cut("void copyup(", "\n}")}
}
${cut("static void make_simkeys(", "static void dotest(")}
int main(int argc, char **argv) {
  FILE *in = fopen(argv[1], "r");
  int empty, rot, dx, count, i, j;
  while (fscanf(in, "%d %d %d %d", &empty, &rot, &dx, &count) == 4) {
    for (i = 0; i < count; i++)
      fscanf(in, "%u", &numbers[i]);
    for (i = 0; i < 20; i++)
      for (j = 0; j < 10; j++)
        pit[i][j] = i >= empty && j == 0 ? 0 : EMPTY;
    taken = 0;
    make_simkeys(2, 0, 2 + dx, 0, rot);
    printf("%s|%d\\n", simkeys, taken);
  }
  return 0;
}
`;

const write = process.argv.includes("--write");
const cases = paceCases(write ? 300 : 100000, write ? 1996 : 7);
const output = buildAndRun({
  write: { "pace_oracle.c": program },
  build: ["-O2", "-w", "pace_oracle.c"],
  input: cases.map((c) => [c.empty, c.rot, c.dx, c.numbers.length, ...c.numbers].join(" ")).join("\n"),
});
const expected = output.split("\n").filter(Boolean);
if (write) {
  writeFileSync(`${here}../fixtures/pace.json`, `${JSON.stringify(expected)}\n`);
  console.log("Wrote tests/fixtures/pace.json");
}
const differences = paceDifferences(cases, expected);
console.log({ cases: cases.length, waits: expected.join("").split("*").length - 1 }, `${differences.length} differences`);
if (differences.length) {
  console.log(differences.slice(0, 10));
  process.exitCode = 1;
}
