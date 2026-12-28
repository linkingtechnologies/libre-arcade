// SPDX-License-Identifier: GPL-3.0-or-later
// Replays what the original Java classes did (test/oracle/OracleHarness.java)
// on the JavaScript port and fails at the first difference.

import assert from "node:assert/strict";

import "../../public/src/graph.js";
import "../../public/src/generator.js";
import "../../public/src/ai.js";
import "../../public/src/rules.js";

export const GG = globalThis.GraphGame;

// java.util.Random, to feed the JavaScript generator the exact numbers that
// the seeded Math.random() gave the Java one. The 48-bit state is held as two
// 24-bit halves. Seeds are whole numbers from 0.
export function javaRandom(seed) {
  const HALF = 2 ** 24;
  let low = seed % HALF ^ 0xece66d;
  let high = Math.floor(seed / HALF) ^ 0x5de;
  const next = (bits) => {
    const product = low * 0xece66d + 0xb;
    high = (high * 0xece66d + low * 0x5de + Math.floor(product / HALF)) % HALF;
    low = product % HALF;
    return high * 2 ** (bits - 24) + (low >>> (48 - bits));
  };
  return () => (next(26) * 2 ** 27 + next(27)) * 2 ** -53;
}

const bits = new DataView(new ArrayBuffer(4));
const floatBits = (value) => {
  bits.setFloat32(0, value);
  return bits.getInt32(0);
};

export function graphFromSeed(seed, level) {
  return GG.generateGraph(GG.PRESETS[level - 1], javaRandom(seed));
}

function shape(graph) {
  const index = new Map(graph.nodes.map((node, i) => [node, i]));
  return {
    nodes: graph.nodes.flatMap((node) => [node.x, node.y]),
    edges: graph.edges.flatMap((edge) => [index.get(edge.node1), index.get(edge.node2)]),
    start: index.get(graph.start),
    finish: index.get(graph.finish),
  };
}

function pathOf(graph, all) {
  const path = graph.shortestPath(graph.start.multiNode, graph.finish.multiNode);
  return path && path.map((edge) => all.indexOf(edge));
}

const valuesOf = (all) => all.flatMap((edge, i) => (edge.value !== 0 ? [i, floatBits(edge.value)] : []));

function sameShape(graph, expected, label) {
  const { nodes, edges, start, finish } = expected;
  assert.deepEqual(shape(graph), { nodes, edges, start, finish }, `${label}: graph`);
}

function fromDump({ nodes, edges, start, finish }) {
  const graph = new GG.Graph();
  for (let i = 0; i < nodes.length; i += 2) graph.addNode(new GG.Node(nodes[i], nodes[i + 1], graph));
  graph.start = graph.nodes[start];
  graph.finish = graph.nodes[finish];
  for (let i = 0; i < edges.length; i += 2) {
    graph.addEdge(new GG.Edge(graph.nodes[edges[i]], graph.nodes[edges[i + 1]]));
  }
  return graph;
}

export function checkGraph(expected) {
  const label = `graph seed ${expected.seed} level ${expected.level}`;
  const graph = graphFromSeed(expected.seed, expected.level);
  sameShape(graph, expected, label);
  assert.deepEqual(pathOf(graph, graph.edges.slice()), expected.path, `${label}: shortest path`);
  return { moves: 0 };
}

export function checkGame(expected) {
  const label = `game seed ${expected.seed}`;
  const graph = graphFromSeed(expected.seed, expected.level);
  sameShape(graph, expected, label);
  const all = graph.edges.slice();
  let role = GG.SHORT;
  let decisions = 0;
  for (const [n, move] of expected.moves.entries()) {
    const at = `${label} move ${n + 1}`;
    if (move.values !== null) {
      for (const edge of all) edge.value = 0;
      const choice = GG.chooseEdge(graph);
      assert.deepEqual(valuesOf(all), move.values, `${at}: edge values`);
      assert.equal(all.indexOf(choice), move.edge, `${at}: chosen edge`);
      decisions++;
    }
    assert.ok(GG.isLegal(graph, all[move.edge]), `${at}: legal`);
    GG.applyMove(graph, all[move.edge], role);
    assert.deepEqual(pathOf(graph, all), move.path, `${at}: shortest path`);
    assert.equal(GG.winner(graph), move.winner, `${at}: winner`);
    role = role === GG.SHORT ? GG.CUT : GG.SHORT;
  }
  assert.notEqual(expected.moves.at(-1).winner, 0, `${label}: finished`);
  return { moves: expected.moves.length, decisions };
}

export function checkSynthetic(expected) {
  const label = `synthetic seed ${expected.seed}`;
  const graph = fromDump(expected);
  const all = graph.edges.slice();
  for (const i of expected.shorted) all[i].shorten();
  const choice = GG.chooseEdge(graph);
  assert.equal(all.indexOf(choice), expected.choice, `${label}: chosen edge`);
  assert.deepEqual(valuesOf(all), expected.values, `${label}: edge values`);
  assert.deepEqual(pathOf(graph, all), expected.path, `${label}: shortest path`);
  return { moves: 1 };
}

export function checkSelect(expected) {
  const graph = graphFromSeed(expected.seed, expected.level);
  const all = graph.edges.slice();
  for (const i of expected.shorted) all[i].shorten();
  // The one deliberate difference (rules.js): a point lying exactly on an edge
  // always finds it, where the original may compute NaN and miss it. Any other
  // difference fails.
  const passesThrough = ({ node1: a, node2: b }, x, y) =>
    (b.x - a.x) * (y - a.y) === (b.y - a.y) * (x - a.x) &&
    x >= Math.min(a.x, b.x) && x <= Math.max(a.x, b.x) &&
    y >= Math.min(a.y, b.y) && y <= Math.max(a.y, b.y);
  let points = 0;
  let onLineOnly = 0;
  for (let y = 0; y <= graph.height; y++) {
    for (let x = 0; x <= graph.width; x++) {
      const edge = GG.nearestEdge(graph, x, y);
      // As in the original, an owned edge never becomes the selection.
      const got = edge === null || edge.shorted ? -1 : all.indexOf(edge);
      if (got !== expected.points[points]) {
        assert.ok(edge && passesThrough(edge, x, y), `selection seed ${expected.seed} at ${x},${y}`);
        onLineOnly++;
      }
      points++;
    }
  }
  assert.equal(points, expected.points.length);
  return { points, onLineOnly };
}

export function checkGeometry({ cases }) {
  for (const c of cases) {
    const [ax, ay, bx, by, cx, cy, dx, dy, crosses, distance] = c;
    const a = new GG.Edge(new GG.Node(ax, ay), new GG.Node(bx, by));
    const b = new GG.Edge(new GG.Node(cx, cy), new GG.Node(dx, dy));
    assert.equal(a.crosses(b) ? 1 : 0, crosses, `crosses ${c}`);
    assert.equal(a.node1.distTo(a.node2), distance, `distance ${c}`);
  }
  return { cases: cases.length };
}

export const CHECKS = {
  geometry: checkGeometry,
  graphs: checkGraph,
  games: checkGame,
  synthetic: checkSynthetic,
  select: checkSelect,
};
