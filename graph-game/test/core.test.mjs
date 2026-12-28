// SPDX-License-Identifier: GPL-3.0-or-later
// Properties of the graphs and the rules of a game.

import assert from "node:assert/strict";
import { test } from "node:test";

import { GG, javaRandom } from "./support/compare.mjs";
import "../public/src/match.js";

const { SHORT, CUT, PRESETS } = GG;

// A small board drawn by hand: nodes as [x, y], edges as pairs of indexes.
function board(points, links) {
  const graph = new GG.Graph(150, 100);
  for (const [x, y] of points) graph.addNode(new GG.Node(x, y, graph));
  graph.start = graph.nodes[0];
  graph.finish = graph.nodes.at(-1);
  for (const [a, b] of links) graph.addEdge(new GG.Edge(graph.nodes[a], graph.nodes[b]));
  return graph;
}

const diamond = () => board([[0, 50], [50, 0], [50, 90], [100, 50]], [[0, 1], [1, 3], [0, 2], [2, 3]]);

test("every preset gives 60 nodes, a connected graph, start left and finish right", () => {
  for (const [level, preset] of PRESETS.entries()) {
    for (let seed = 0; seed < 20; seed++) {
      const graph = GG.generateGraph(preset, javaRandom(seed));
      const label = `level ${level + 1} seed ${seed}`;
      assert.equal(graph.nodes.length, 60, label);
      assert.ok(graph.nodes.every((node) => node.edges.length >= 2), `${label}: degree`);
      assert.ok(graph.start.x >= 3 && graph.start.x <= 20 && graph.start.y >= 3 && graph.start.y <= 20, label);
      assert.ok(graph.finish.x >= 131 && graph.finish.x <= 147 && graph.finish.y >= 81 && graph.finish.y <= 97, label);
      for (const [i, edge] of graph.edges.entries()) {
        for (const other of graph.edges.slice(i + 1)) {
          const ends = [edge.node1, edge.node2];
          if (ends.includes(other.node1) || ends.includes(other.node2)) continue;
          // What the generator checks: the newer edge against the older one.
          assert.ok(!other.crosses(edge), `${label}: crossing edges`);
        }
      }
      assert.ok(graph.shortestPath(graph.start.multiNode, graph.finish.multiNode), `${label}: A reaches B`);
    }
  }
});

// Original behaviour, kept: the test is not symmetric in single precision, so
// a sloping edge can be drawn across a horizontal one (about 2% of boards).
test("the crossing test can miss a crossing with a horizontal edge", () => {
  const edge = (x1, y1, x2, y2) => new GG.Edge({ x: x1, y: y1 }, { x: x2, y: y2 });
  const sloping = edge(134, 21, 132, 46);
  const horizontal = edge(122, 33, 145, 33);
  assert.ok(sloping.crosses(horizontal));
  assert.ok(!horizontal.crosses(sloping));
});

// Original behaviour, kept: the generator only asks for two edges per node, so
// now and then (about 0.2% of the sparsest boards) A and B start apart. CUT
// then wins as soon as SHORT has moved.
test("a board with A and B apart is won by CUT after the first move", () => {
  const match = new GG.Match({ level: 1, random: javaRandom(100308) });
  const { graph } = match;
  assert.equal(graph.shortestPath(graph.start.multiNode, graph.finish.multiNode), null);
  assert.equal(match.winner, 0);
  assert.ok(match.playComputer());
  assert.equal(match.winner, CUT);
});

test("denser presets give more edges and shorter routes", () => {
  const average = (preset, measure) => {
    let total = 0;
    for (let seed = 100; seed < 140; seed++) total += measure(GG.generateGraph(preset, javaRandom(seed)));
    return total / 40;
  };
  const edges = PRESETS.map((preset) => average(preset, (graph) => graph.edges.length));
  const route = PRESETS.map((preset) =>
    average(preset, (graph) => graph.shortestPath(graph.start.multiNode, graph.finish.multiNode).length),
  );
  assert.deepEqual(edges, [...edges].sort((a, b) => a - b));
  assert.deepEqual(route, [...route].sort((a, b) => b - a));
});

test("contraction merges the two ends and keeps the internal edge in the list", () => {
  const graph = diamond();
  const edge = graph.edges[0];
  edge.shorten();
  edge.shorten();
  assert.equal(edge.node1.multiNode, edge.node2.multiNode);
  assert.equal(graph.multiNodes.length, 3);
  assert.ok(edge.node1.multiNode.edges.includes(edge));
  assert.equal(new Set(edge.node1.multiNode.edges).size, edge.node1.multiNode.edges.length);
});

test("removal takes the edge out of the graph, its nodes and their multinodes", () => {
  const graph = diamond();
  const edge = graph.edges[0];
  graph.removeEdge(edge);
  assert.equal(graph.edges.length, 3);
  for (const node of [edge.node1, edge.node2]) {
    assert.ok(!node.edges.includes(edge));
    assert.ok(!node.multiNode.edges.includes(edge));
  }
});

test("SHORT wins by contracting A to B; CUT wins by leaving no route", () => {
  const short = new GG.Match({ mode: "two", graph: diamond() });
  assert.equal(short.turn, SHORT);
  const [a, b, c, d] = short.graph.edges;
  assert.ok(short.play(a));
  assert.ok(short.play(c));
  assert.equal(short.winner, 0);
  assert.ok(short.play(b));
  assert.equal(short.winner, SHORT);
  assert.deepEqual(short.winningPath(), [b, a]);
  assert.ok(!short.play(d), "no move after the end");

  const cut = new GG.Match({ mode: "two", graph: diamond() });
  const edges = cut.graph.edges.slice();
  cut.play(edges[0]);
  cut.play(edges[1]);
  cut.play(edges[2]);
  cut.play(edges[3]);
  assert.equal(cut.winner, CUT);
  assert.deepEqual(cut.winningPath(), []);
});

test("an edge SHORT owns or CUT removed cannot be played; a redundant one can", () => {
  const match = new GG.Match({
    mode: "two",
    graph: board([[0, 0], [40, 0], [20, 30], [100, 50]], [[0, 1], [1, 2], [0, 2], [2, 3], [1, 3]]),
  });
  const [a, b, c, d] = match.graph.edges.slice();
  match.play(a);
  assert.ok(!match.play(a), "owned");
  match.play(d);
  assert.ok(!match.play(d), "removed");
  match.play(b);
  assert.equal(match.turn, CUT);
  assert.ok(match.play(c), "both ends already joined, still a legal (wasted) move");
});

test("the computer takes a winning edge at once", () => {
  const graph = board([[0, 0], [50, 0], [100, 0]], [[0, 1], [1, 2]]);
  graph.edges[0].shorten();
  const choice = GG.chooseEdge(graph);
  assert.equal(choice, graph.edges[1]);
  assert.equal(choice.value, Infinity);
});

test("against the computer: the computer is SHORT, moves first, and every game ends", () => {
  for (let seed = 0; seed < 10; seed++) {
    const random = javaRandom(seed);
    const match = new GG.Match({ level: (seed % 5) + 1, random });
    assert.ok(match.isComputerTurn());
    while (!match.winner) {
      if (match.isComputerTurn()) {
        assert.ok(match.playComputer());
      } else {
        assert.ok(!match.playComputer());
        const legal = match.graph.edges.filter((edge) => !edge.shorted);
        assert.ok(match.play(legal[Math.floor(random() * legal.length)]));
      }
    }
    assert.ok(match.winner === SHORT || match.winner === CUT);
    if (match.winner === SHORT) assert.ok(match.winningPath().length > 0);
  }
});

test("a point on an edge selects it, also where the original computes NaN", () => {
  let checked = 0;
  for (let seed = 0; seed < 20; seed++) {
    const graph = GG.generateGraph(PRESETS[2], javaRandom(seed));
    for (const edge of graph.edges) {
      const { node1: a, node2: b } = edge;
      const x = (a.x + b.x) / 2;
      const y = (a.y + b.y) / 2;
      if (!Number.isInteger(x) || !Number.isInteger(y)) continue;
      assert.equal(GG.nearestEdge(graph, x, y), edge, `seed ${seed} at ${x},${y}`);
      checked++;
    }
  }
  assert.ok(checked > 100);
});

test("nothing is selected far from every edge", () => {
  assert.equal(GG.nearestEdge(diamond(), 140, 5), null);
});
