#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Round robin between the computer players.
// Usage: node tools/bench.mjs [--seeds N] [--players id,id,...]
// Each pairing plays N seeds with both colours; prints a Markdown table.
import { playMatch } from "../public/src/match.js";
import { ENGINES, engineById } from "../public/src/engines.js";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i < 0 ? fallback : args[i + 1];
};
const seeds = Number(option("--seeds", 5));
const ids = option("--players", ENGINES.map((e) => e.id).join()).split(",");
const total = Object.fromEntries(ids.map((id) => [id, { won: 0, played: 0, ms: 0 }]));
const rows = [];
for (let i = 0; i < ids.length; i++) {
  for (let j = i + 1; j < ids.length; j++) {
    const score = [0, 0];
    let moves = 0;
    for (let seed = 0; seed < seeds; seed++) {
      for (const swap of [0, 1]) {
        const pair = swap ? [ids[j], ids[i]] : [ids[i], ids[j]];
        const result = playMatch(pair[0], pair[1], 5000 + seed);
        moves += result.moves;
        if (result.winner !== null) score[result.winner ^ swap]++;
        pair.forEach((id, side) => {
          total[id].played++;
          total[id].ms += result.msPerMove[side];
          if (result.winner === side) total[id].won++;
        });
      }
    }
    rows.push(`| ${engineById(ids[i]).label} | ${engineById(ids[j]).label} | ${score[0]}-${score[1]} | ${Math.round(moves / (seeds * 2))} |`);
    console.error(rows.at(-1));
  }
}
console.log("| A | B | A-B | avg moves |\n|---|---|---|---|\n" + rows.join("\n"));
console.log("\n| player | won | played | share | ms per move |\n|---|---|---|---|---|");
for (const id of [...ids].sort((a, b) => total[b].won / total[b].played - total[a].won / total[a].played)) {
  const t = total[id];
  console.log(`| ${engineById(id).label} | ${t.won} | ${t.played} | ${Math.round((100 * t.won) / t.played)}% | ${(t.ms / t.played).toFixed(1)} |`);
}
