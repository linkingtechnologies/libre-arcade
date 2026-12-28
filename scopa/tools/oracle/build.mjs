// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

// Builds the harness source: the original routines, cut by line number from the
// preserved scopa.inf, followed by driver.inf. Only three things are changed:
// random() in shuffle reads the draw from input, and computermove prints its
// choice instead of drawing it and waiting for a click.

import { readFile } from "node:fs/promises";

const original = new URL("../../reference/scopa_z6/source/scopa.inf", import.meta.url);

export async function harnessSource() {
  const lines = (await readFile(original, "utf8")).split("\n");
  const cut = (from, to) => lines.slice(from - 1, to).join("\n");
  let text = [cut(3, 29), cut(33, 643), cut(645, 674)].join("\n");

  const patches = [
    ["random(40-i)-1", "readnum()-1"],
    ["showmove(1,cmove);", 'print "X "; emitmove(cmove);'],
    ["while (accept()~=13);", ""],
    ["evaltree(player1,movesrem,1);", 'print "V ", evaltree(player1,movesrem,1), " ";'],
  ];
  for (const [from, to] of patches) {
    if (text.split(from).length !== 2) throw new Error(`expected exactly one "${from}"`);
    text = text.replace(from, () => to);
  }
  return `${text}\n${await readFile(new URL("driver.inf", import.meta.url), "utf8")}`;
}
