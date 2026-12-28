// SPDX-License-Identifier: GPL-3.0-or-later
// One game from the first move to the win, without any drawing. The order of
// play follows GraphCanvas.java from Graph Game 1.1a.
// Copyright 2001-2010 Mikhail Kryshen <mikhail@kryshen.net>
// JavaScript port: 2026, Libre Arcade.

(function (GG) {
  "use strict";

  // mode "computer": the computer plays SHORT and the person plays CUT. It is
  // the only computer pairing the 1.1a settings allow. Mode "two": both sides
  // are people on the same device.
  class Match {
    constructor({ mode = "computer", level = GG.DEFAULT_LEVEL, random = Math.random, graph } = {}) {
      this.mode = mode;
      this.level = level;
      this.graph = graph ?? GG.generateGraph(GG.PRESETS[level - 1], random);
      // Every edge of the new graph, kept so that cut edges can still be drawn
      // as traces.
      this.allEdges = this.graph.edges.slice();
      this.turn = GG.SHORT;
      this.moves = { [GG.SHORT]: 0, [GG.CUT]: 0 };
      this.winner = 0;
      this.last = null;
    }

    isComputerTurn() {
      return this.winner === 0 && this.mode === "computer" && this.turn === GG.SHORT;
    }

    play(edge) {
      if (this.winner !== 0 || !GG.isLegal(this.graph, edge)) return false;
      GG.applyMove(this.graph, edge, this.turn);
      this.moves[this.turn]++;
      this.last = { edge, role: this.turn };
      this.winner = GG.winner(this.graph);
      if (this.winner === 0) this.turn = this.turn === GG.SHORT ? GG.CUT : GG.SHORT;
      return true;
    }

    playComputer() {
      return this.isComputerTurn() && this.play(GG.chooseEdge(this.graph));
    }

    // The contracted edges that join the two highlighted nodes, once SHORT
    // has won. For drawing only.
    winningPath() {
      if (this.winner !== GG.SHORT) return [];
      const { start, finish } = this.graph;
      const via = new Map([[start, null]]);
      const queue = [start];
      for (const node of queue) {
        for (const edge of node.edges) {
          if (!edge.shorted) continue;
          const next = edge.node1 === node ? edge.node2 : edge.node1;
          if (via.has(next)) continue;
          via.set(next, { edge, from: node });
          queue.push(next);
        }
      }
      const path = [];
      for (let step = via.get(finish); step; step = via.get(step.from)) path.push(step.edge);
      return path;
    }
  }

  Object.assign(GG, { Match });
})((globalThis.GraphGame ??= {}));
