#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Figures quoted in ALGORITHM-ANALYSIS.md and QA-REPORT.md. The port matches
// the Java classes move for move, so it can stand in for them here.
//   node tools/stats.mjs [graphs per level] [games per level and pairing]

import { GG, javaRandom } from "../test/support/compare.mjs";
import "../public/src/match.js";

const GRAPHS = Number(process.argv[2] ?? 1000);
const GAMES = Number(process.argv[3] ?? 40);
const mean = (list) => (list.reduce((a, b) => a + b, 0) / list.length).toFixed(1);

console.log("level | edges | degree | A-B edges | boards with a crossing | boards with A and B apart");
for (let level = 1; level <= 5; level++) {
  const edges = [];
  const degree = [];
  const route = [];
  let crossed = 0;
  let apart = 0;
  for (let seed = 0; seed < GRAPHS; seed++) {
    const graph = GG.generateGraph(GG.PRESETS[level - 1], javaRandom(level * 100000 + seed));
    edges.push(graph.edges.length);
    degree.push((2 * graph.edges.length) / graph.nodes.length);
    const path = graph.shortestPath(graph.start.multiNode, graph.finish.multiNode);
    if (path) route.push(path.length);
    else apart++;
    const meet = (a, b) => ![a.node1, a.node2].some((n) => n === b.node1 || n === b.node2) && a.crosses(b);
    if (graph.edges.some((a, i) => graph.edges.slice(i + 1).some((b) => meet(a, b)))) crossed++;
  }
  console.log(`${level} | ${mean(edges)} | ${mean(degree)} | ${mean(route)} | ${((100 * crossed) / GRAPHS).toFixed(1)}% | ${((100 * apart) / GRAPHS).toFixed(1)}%`);
}

const PAIRINGS = [
  ["computer SHORT v computer CUT", true, true],
  ["computer SHORT v random CUT", true, false],
  ["random SHORT v computer CUT", false, true],
];
console.log(`\nSHORT wins out of ${GAMES} games`);
console.log(`level | ${PAIRINGS.map(([name]) => name).join(" | ")}`);
for (let level = 1; level <= 5; level++) {
  const row = PAIRINGS.map(([, shortAi, cutAi], pairing) => {
    let wins = 0;
    for (let game = 0; game < GAMES; game++) {
      const random = javaRandom(level * 1000000 + pairing * 10000 + game);
      const match = new GG.Match({ mode: "two", level, random });
      while (!match.winner) {
        const ai = match.turn === GG.SHORT ? shortAi : cutAi;
        const legal = match.graph.edges.filter((edge) => !edge.shorted);
        match.play(ai ? GG.chooseEdge(match.graph) : legal[Math.floor(random() * legal.length)]);
      }
      if (match.winner === GG.SHORT) wins++;
    }
    return wins;
  });
  console.log(`${level} | ${row.join(" | ")}`);
}
