// SPDX-License-Identifier: GPL-3.0-or-later
// JavaScript port of the move evaluation in ComputerPlayer.java from
// Graph Game 1.1a.
// Copyright 2001-2010 Mikhail Kryshen <mikhail@kryshen.net>
// JavaScript port: 2026, Libre Arcade.
//
// Short-path centrality: find up to 128 short paths between the two
// highlighted nodes, give every edge 1/length for each path it lies on
// (three quarters of that where the path is narrow), take the highest. Both
// sides use the same evaluation.

(function (GG) {
  "use strict";

  const f = Math.fround;
  const PATHS = 128;

  // A path as the Java Path: stored from the finish back to the start, so
  // the i-th edge counted from the start is at length - 1 - i.
  const edgeAt = (path, i) => path[path.length - 1 - i];

  // Adds one path to the edge values. False stops the search.
  function handlePath(graph, path) {
    const length = path.length;
    if (length === 1) {
      edgeAt(path, 0).value = Infinity;
      return false;
    }
    const inner = (multiNode) =>
      multiNode !== graph.start.multiNode &&
      multiNode !== graph.finish.multiNode &&
      multiNode.edges.length <= 2;
    const share = f(1 / length);
    for (const edge of path) {
      const narrow = inner(edge.node1.multiNode) || inner(edge.node2.multiNode);
      edge.value = f(edge.value + f(share * (narrow ? 0.75 : 1)));
    }
    return true;
  }

  // ComputerPlayer.ien: a variant of Yen's k shortest paths. Unlike the
  // textbook algorithm it also blocks the edges used by candidates that have
  // not been accepted yet, so it can miss some short paths. Kept as written.
  function evaluate(graph, k = PATHS) {
    for (const edge of graph.edges) edge.value = 0;
    const from = graph.start.multiNode;
    const to = graph.finish.multiNode;
    let accepted = graph.shortestPath(from, to);
    if (accepted === null) return 0;

    const paths = [accepted];
    const used = new Set([accepted]);
    if (!handlePath(graph, accepted)) return 1;
    let counted = 1;

    for (let t = 1; t < k; t++) {
      for (let i = 0; i < accepted.length; i++) {
        for (const path of paths) {
          let sameRoot = true;
          for (let j = 0; j < i; j++) {
            if (edgeAt(accepted, j) !== edgeAt(path, j)) {
              sameRoot = false;
              break;
            }
          }
          if (sameRoot) edgeAt(path, i).enabled = false;
        }

        let spur = from;
        for (let j = 0; j < i; j++) {
          for (const edge of spur.edges) edge.enabled = false;
          spur = edgeAt(accepted, j).otherSide(spur);
        }

        const candidate = graph.shortestPath(spur, to);
        if (candidate !== null) {
          for (let j = i - 1; j >= 0; j--) candidate.push(edgeAt(accepted, j));
          paths.push(candidate);
        }

        for (const edge of graph.edges) edge.enabled = true;
      }

      // The shortest candidate not used yet; the oldest one wins a tie.
      accepted = null;
      for (const path of paths) {
        if (!used.has(path) && (accepted === null || path.length < accepted.length)) {
          accepted = path;
        }
      }
      if (accepted === null) break;
      used.add(accepted);
      if (!handlePath(graph, accepted)) break;
      counted++;
    }
    return counted;
  }

  // ComputerPlayer.findEdge: the edge both sides would play. The first edge
  // in creation order wins a tie.
  function chooseEdge(graph) {
    evaluate(graph);
    let best = null;
    for (const edge of graph.edges) {
      edge.enabled = true;
      if (best === null || edge.value > best.value) best = edge;
    }
    return best;
  }

  Object.assign(GG, { PATHS, evaluate, chooseEdge });
})((globalThis.GraphGame ??= {}));
