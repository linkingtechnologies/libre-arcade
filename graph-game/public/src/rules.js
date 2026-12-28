// SPDX-License-Identifier: GPL-3.0-or-later
// JavaScript port of the move rules and win test (GraphCanvas.java,
// HumanPlayer.java, Player.java) from Graph Game 1.1a.
// Copyright 2001-2010 Mikhail Kryshen <mikhail@kryshen.net>
// JavaScript port: 2026, Libre Arcade.

(function (GG) {
  "use strict";

  const CUT = 1;
  const SHORT = 2;

  // SHORT moves first. Any edge still on the board and not yet taken by SHORT
  // may be played, including one whose ends are already joined (a move that
  // changes nothing, as in the original).
  function isLegal(graph, edge) {
    return !edge.shorted && graph.edges.includes(edge);
  }

  function applyMove(graph, edge, role) {
    if (role === SHORT) edge.shorten();
    else graph.removeEdge(edge);
  }

  // GraphCanvas.nextTurn: SHORT, CUT, or 0 while the game goes on.
  function winner(graph) {
    if (graph.finish.multiNode === graph.start.multiNode) return SHORT;
    if (graph.shortestPath(graph.start.multiNode, graph.finish.multiNode) === null) return CUT;
    return 0;
  }

  const distance = (ax, ay, bx, by) => Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));

  // HumanPlayer.mouseMoved: the edge nearest to a point given in whole graph
  // units, within width/20 of it. It may return an edge SHORT already owns;
  // the caller then keeps the previous selection, as the original does.
  //
  // Kept from the original: the perpendicular distance is used only when the
  // angle at the point is at least 90 degrees, otherwise the distance to the
  // nearer end.
  //
  // Changed: the value under the square root is not allowed below zero. In the
  // original, rounding can make it slightly negative for a point lying exactly
  // on an edge; the distance becomes NaN and that edge is not chosen. A mouse
  // hides this (the highlight stays from the pixel before), a tap does not.
  function nearestEdge(graph, x, y) {
    let best = null;
    let limit = Math.trunc(graph.width / 20);
    for (const edge of graph.edges) {
      const a = edge.node1;
      const b = edge.node2;
      let ab2 = distance(a.x, a.y, b.x, b.y);
      ab2 *= ab2;
      if (ab2 === 0) continue;
      const ac = distance(a.x, a.y, x, y);
      const bc = distance(b.x, b.y, x, y);
      const ac2 = ac * ac;
      const bc2 = bc * bc;
      const d =
        ac2 + bc2 <= ab2
          ? Math.sqrt(Math.max(0, ac2 - ((ac2 + ab2 - bc2) * (ac2 + ab2 - bc2)) / (4 * ab2)))
          : Math.min(ac, bc);
      if (d <= limit) {
        limit = d;
        best = edge;
      }
    }
    return best;
  }

  Object.assign(GG, { CUT, SHORT, isLegal, applyMove, winner, nearestEdge });
})((globalThis.GraphGame ??= {}));
