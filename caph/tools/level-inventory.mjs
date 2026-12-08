#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Writes docs/m1/LEVEL-INVENTORY.csv from the 25 historical maps in public/maps (copies of reference/caph-1.1/share/caph/maps,
// checked by test/reference.test.mjs), in the order of maps.list, which is the order the game plays them.
//   node tools/level-inventory.mjs            write docs/m1/LEVEL-INVENTORY.csv
//   node tools/level-inventory.mjs --stdout   print it

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseMap, parseMapList } from "../public/src/maps.mjs";
import {
  CONCAVE_BEND, CONCAVE_CONST, CONCAVE_FLAG_BKGROUND, CONCAVE_FLAG_LOOP, CONCAVE_FLAG_PLAYER, CONCAVE_FLAG_TARGET,
  CONCAVE_FLY, CONCAVE_PHANTOM, CONCAVE_SOFT, CONCAVE_TYPE_MASK,
} from "../public/src/phys.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const TYPE_NAMES = [
  [CONCAVE_CONST, "const"],
  [CONCAVE_SOFT, "soft"],
  [CONCAVE_BEND, "bend"],
  [CONCAVE_PHANTOM, "phantom"],
  [CONCAVE_FLY, "fly"],
];

export function levelInventory() {
  const dir = join(ROOT, "public/maps");
  const names = parseMapList(readFileSync(join(dir, "maps.list"), "latin1"));
  const header = [
    "order", "file", "bytes", "sha256", "save_format", "width", "height", "objects", "points", "links",
    "solid", "const", "soft", "bend", "phantom", "fly", "player", "target", "background", "loop", "header_line",
  ];
  const rows = [header.join(",")];
  names.forEach((file, k) => {
    const buf = readFileSync(join(dir, file));
    const map = parseMap(buf.toString("latin1"));
    const count = { solid: 0, const: 0, soft: 0, bend: 0, phantom: 0, fly: 0 };
    let points = 0, player = 0, target = 0, background = 0, loop = 0;
    for (const o of map.objects) {
      points += o.pts.length / 2;
      const type = o.flags & CONCAVE_TYPE_MASK;
      const name = TYPE_NAMES.find(([bit]) => type & bit)?.[1] ?? "solid";
      count[name]++;
      if (o.flags & CONCAVE_FLAG_PLAYER) player++;
      if (o.flags & CONCAVE_FLAG_TARGET) target++;
      if (o.flags & CONCAVE_FLAG_BKGROUND) background++;
      if (o.flags & CONCAVE_FLAG_LOOP) loop++;
    }
    const links = map.links.reduce((s, l) => s + l.length, 0);
    // Two layouts (git history of the SourceForge repository): A, saved by the map writer of 2009, which wrote link
    // weights as "%4.8f" and no display line, then converted by share/caph/conv (commit 498fbe6, 2009-12-30), a sed
    // that put "display 1024 768" with no trailing space in place of the old first data line; B, written by the
    // maps_save() of c21de91 (2009-12-30) and of 1.1: "display %i %i \n" and weights as "%1.2f". A level with no
    // links (start.map) is classified by its display line alone.
    const format = map.displayLine && !map.displayLine.endsWith(" \n") ? "A" : "B";
    if (map.weightDigits !== null && map.weightDigits !== (format === "A" ? 8 : 2)) throw new Error(`${file}: mixed layout`);
    rows.push([
      k + 1, file, buf.length, createHash("sha256").update(buf).digest("hex"), format, map.width, map.height,
      map.objects.length, points, links, count.solid, count.const, count.soft, count.bend, count.phantom, count.fly,
      player, target, background, loop, JSON.stringify(map.header),
    ].join(","));
  });
  return rows.join("\n") + "\n";
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const csv = levelInventory();
  if (process.argv.includes("--stdout")) process.stdout.write(csv);
  else writeFileSync(join(ROOT, "docs/m1/LEVEL-INVENTORY.csv"), csv);
}
