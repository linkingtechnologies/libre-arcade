// SPDX-License-Identifier: GPL-3.0-or-later
// JavaScript port of GraphGenerator.java and of the difficulty presets in
// Game.java from Graph Game 1.1a.
// Copyright 2001-2010 Mikhail Kryshen <mikhail@kryshen.net>
// JavaScript port: 2026, Libre Arcade.

(function (GG) {
  "use strict";

  const NODE_COUNT = 60;
  const NODE_INTERVAL = 10; // exclusion half-side around every node
  const WIDTH = 150;
  const HEIGHT = 100;
  const EDGE_DISTANCE = 3; // half-side of the square an edge must not touch

  // Game.java, SettingsPane: the five positions of the difficulty scrollbar.
  // Sparse graphs are hard for SHORT, dense graphs are hard for CUT.
  const PRESETS = Object.freeze(
    [
      [3, 3],
      [3, 4],
      [3, 5],
      [4, 6],
      [4, 7],
    ].map(([min, max]) => Object.freeze({ min, max })),
  );
  const DEFAULT_LEVEL = 3; // 1..5

  // Returns a new graph. `random` stands for Java's Math.random().
  function generateGraph({ min, max } = PRESETS[DEFAULT_LEVEL - 1], random = Math.random) {
    const rnd = (lower, upper) => Math.trunc((upper - lower + 1) * random() + lower);
    let graph;
    do {
      graph = createNodes(rnd);
    } while (!createEdges(graph, rnd, min, max));
    return graph;
  }

  function createNodes(rnd) {
    for (;;) {
      const graph = new GG.Graph(WIDTH, HEIGHT);
      const taken = new Uint8Array(WIDTH * HEIGHT);
      const addNode = (x, y) => {
        for (let i = Math.max(x - NODE_INTERVAL, 0); i <= Math.min(x + NODE_INTERVAL, WIDTH - 1); i++) {
          for (let j = Math.max(y - NODE_INTERVAL, 0); j <= Math.min(y + NODE_INTERVAL, HEIGHT - 1); j++) {
            taken[i * HEIGHT + j] = 1;
          }
        }
        const node = new GG.Node(x, y, graph);
        graph.addNode(node);
        return node;
      };

      // The bounds of the finish node are reversed in the original, which
      // makes its usual range 131..146 by 81..96.
      graph.start = addNode(rnd(3, 20), rnd(3, 20));
      graph.finish = addNode(rnd(WIDTH - 3, WIDTH - 20), rnd(HEIGHT - 3, HEIGHT - 20));

      let placed = 2;
      let misses = 0;
      while (placed < NODE_COUNT) {
        const x = rnd(0, WIDTH - 1);
        const y = rnd(0, HEIGHT - 1);
        if (!taken[x * HEIGHT + y]) {
          addNode(x, y);
          placed++;
          misses = 0;
        } else if (++misses % 100000 === 0 && !taken.includes(0)) {
          // Not in the original: with no free cell left it would loop for
          // ever. Starting over changes nothing in any run that ends.
          break;
        }
      }
      if (placed === NODE_COUNT) return graph;
    }
  }

  // False when some node ends up with fewer than two edges: the caller then
  // throws the whole graph away, nodes included.
  function createEdges(graph, rnd, min, max) {
    for (const node of graph.nodes) {
      if (createEdgesFor(graph, node, rnd, min, max) < 2) return false;
    }
    return true;
  }

  // Edge selection by proximity. Kept as written: the first candidate is
  // skipped (usually the node itself, but the nearest neighbour when the node
  // is already full), and a node that already has enough edges still takes the
  // next valid one.
  function createEdgesFor(graph, node, rnd, min, max) {
    const wanted = rnd(min, max);
    let count = node.edges.length;
    const candidates = graph.nodes.filter((other) => other.edges.length < max);
    sortByDistance(candidates, 0, candidates.length - 1, node);
    for (let i = 1; i < candidates.length; i++) {
      const edge = new GG.Edge(node, candidates[i]);
      if (isValidEdge(graph, edge)) {
        if (graph.addEdge(edge)) count++;
        if (count >= wanted) return count;
      }
    }
    return count;
  }

  // An edge may not cross an edge it shares no end with, nor touch the small
  // square around any other node.
  function isValidEdge(graph, edge) {
    for (const other of graph.edges) {
      if (
        edge.node1 !== other.node1 &&
        edge.node1 !== other.node2 &&
        edge.node2 !== other.node1 &&
        edge.node2 !== other.node2 &&
        edge.crosses(other)
      ) {
        return false;
      }
    }
    const d = EDGE_DISTANCE;
    const side = (x1, y1, x2, y2) => new GG.Edge({ x: x1, y: y1 }, { x: x2, y: y2 });
    for (const node of graph.nodes) {
      if (node === edge.node1 || node === edge.node2) continue;
      const { x, y } = node;
      if (
        edge.crosses(side(x - d, y - d, x + d, y - d)) ||
        edge.crosses(side(x - d, y + d, x + d, y + d)) ||
        edge.crosses(side(x - d, y - d, x - d, y + d)) ||
        edge.crosses(side(x + d, y - d, x + d, y + d))
      ) {
        return false;
      }
    }
    return true;
  }

  // GraphGenerator.quickSortNodes. Array.prototype.sort would order equal
  // distances differently, and that order decides which edges exist.
  function sortByDistance(a, lo0, hi0, node) {
    let lo = lo0;
    let hi = hi0;
    if (hi0 <= lo0) return;
    const mid = a[(lo0 + hi0) >> 1].distTo(node);
    while (lo <= hi) {
      while (lo < hi0 && a[lo].distTo(node) < mid) lo++;
      while (hi > lo0 && a[hi].distTo(node) > mid) hi--;
      if (lo <= hi) {
        const swapped = a[lo];
        a[lo] = a[hi];
        a[hi] = swapped;
        lo++;
        hi--;
      }
    }
    if (lo0 < hi) sortByDistance(a, lo0, hi, node);
    if (lo < hi0) sortByDistance(a, lo, hi0, node);
  }

  Object.assign(GG, { PRESETS, DEFAULT_LEVEL, generateGraph });
})((globalThis.GraphGame ??= {}));
