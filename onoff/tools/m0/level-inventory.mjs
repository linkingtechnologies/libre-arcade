// SPDX-License-Identifier: GPL-3.0-or-later
// M0 evaluation tooling for ONOFF. Inventories the 25 original levels from
// the recovered src/levels.js (read only) and prints a CSV. For the three
// levels built with Math.random at load time, it evaluates two seeds and
// reports which fields change; their checksum is of the source text.

import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { loadLevels, LEVELS_JS, RANDOM_LEVELS } from "./levels.mjs";

const sha = (s) => createHash("sha256").update(s).digest("hex").slice(0, 16);
const a = loadLevels(1), b = loadLevels(2);
const src = readFileSync(LEVELS_JS, "utf8");

// Split the source array into one text chunk per level, at top-level commas.
const body = src.slice(src.indexOf("export default [") + "export default [".length, src.lastIndexOf("]"));
const chunks = [];
let depth = 0, cur = "";
for (const ch of body) {
  if (ch === "[" || ch === "(") depth++;
  if (ch === "]" || ch === ")") depth--;
  if (ch === "," && depth === 0) { chunks.push(cur); cur = ""; } else cur += ch;
}
if (cur.trim()) chunks.push(cur);
const levelText = chunks.map((c) => c.replace(/\/\/.*$/gm, "").trim()).filter(Boolean);
if (levelText.length !== a.length) throw new Error(`split ${levelText.length} chunks for ${a.length} levels`);
const shots = [...src.matchAll(/\/\/ (https:\/\/cl\.ly\/\S+)/g)].map((m) => m[1]);

const rows = [["level", "guy_xy", "goal_xy", "bars_light", "bars_dark", "spikes_light", "spikes_dark", "spike_dirs", "random", "random_fields", "data_sha256_16", "source_sha256_16", "cl_ly_comment"]];
for (let i = 0; i < a.length; i++) {
  const [guy, goal, bars, spikes] = a[i];
  const on = (x) => Number(x[4]) === 1 || x[4] === true;
  const random = RANDOM_LEVELS.includes(i + 1);
  const fields = [];
  if (random) {
    const [g2, go2, b2, s2] = b[i];
    if (JSON.stringify(guy) !== JSON.stringify(g2)) fields.push("guy");
    if (JSON.stringify(goal) !== JSON.stringify(go2)) fields.push("goal");
    if (JSON.stringify(bars) !== JSON.stringify(b2)) fields.push("bars");
    if (JSON.stringify(spikes) !== JSON.stringify(s2)) fields.push("spikes");
  }
  rows.push([
    i + 1, guy.join(" "), goal.join(" "),
    bars.filter(on).length, bars.filter((x) => !on(x)).length,
    spikes.filter(on).length, spikes.filter((x) => !on(x)).length,
    [...new Set(spikes.map((s) => s[5]))].join(" ") || "-",
    random ? "yes" : "no", fields.join(" ") || "-",
    random ? "varies" : sha(JSON.stringify(a[i])),
    sha(levelText[i]),
    // levels 18 to 25 have no cl.ly comment except where the source has one
    "",
  ]);
}
// Attach cl.ly comments in order to the levels that carry one.
let k = 0;
for (let i = 0; i < a.length; i++) {
  const before = body.split(levelText[i])[0];
  const count = (before.match(/\/\/ https:\/\/cl\.ly\//g) || []).length;
  if (count > k) { rows[i + 1][12] = shots[count - 1]; k = count; }
}
console.log(rows.map((r) => r.join(",")).join("\n"));
