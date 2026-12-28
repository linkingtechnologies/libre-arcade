// SPDX-License-Identifier: GPL-3.0-or-later
// JavaScript port of Graph.java, Node.java, MultiNode.java, Edge.java and
// Path.java from Graph Game 1.1a.
// Copyright 2001-2010 Mikhail Kryshen <mikhail@kryshen.net>
// JavaScript port: 2026, Libre Arcade.
//
// Classic script on purpose: the game then also runs when index.html is opened
// from disk. Node tests import the same file for its side effect.
//
// The order of every list below matters. The computer player breaks ties by
// the order in which edges were created and merged, so no list is ever sorted
// or rebuilt differently from the Java original.

(function (GG) {
  "use strict";

  // Java computes the geometry in single precision.
  const f = Math.fround;

  function removeFrom(list, item) {
    const index = list.indexOf(item);
    if (index < 0) return false;
    list.splice(index, 1);
    return true;
  }

  // Node.java. Java compares nodes by coordinates; coordinates are unique in a
  // graph, so object identity is equivalent here.
  class Node {
    constructor(x, y, graph = null) {
      this.x = x;
      this.y = y;
      this.edges = [];
      this.graph = graph;
      this.multiNode = new MultiNode(graph);
      this.multiNode.nodes.push(this);
    }

    distTo(other) {
      const dx = other.x - this.x;
      const dy = other.y - this.y;
      return Math.round(f(Math.sqrt(dx * dx + dy * dy)));
    }
  }

  // MultiNode.java: the set of nodes that contraction has made one.
  class MultiNode {
    constructor(graph) {
      this.nodes = [];
      this.edges = [];
      this.graph = graph;
      this.mark = 0;
      this.pathEdge = null;
    }

    connect(other) {
      if (this === other) return;
      for (const node of other.nodes) {
        this.nodes.push(node);
        node.multiNode = this;
      }
      // Edges that become internal stay in the list. The computer player
      // counts them when it looks for narrow ways.
      for (const edge of other.edges) {
        if (!this.edges.includes(edge)) this.edges.push(edge);
      }
      removeFrom(this.graph.multiNodes, other);
    }
  }

  // Edge.java.
  class Edge {
    constructor(node1, node2) {
      this.node1 = node1;
      this.node2 = node2;
      this.shorted = false;
      this.enabled = true;
      this.value = 0;
    }

    isVertical() {
      return this.node1.x === this.node2.x;
    }

    slope() {
      if (this.isVertical()) return -1;
      return f(f(this.node2.y - this.node1.y) / f(this.node2.x - this.node1.x));
    }

    intercept() {
      if (this.isVertical()) return this.node1.x;
      return f(this.node1.y - f(this.node1.x * this.slope()));
    }

    // Edge.crosses. Two vertical segments never cross, even when they overlap,
    // and parallel lines divide by zero; both are the original behaviour.
    crosses(other) {
      if (other.isVertical()) {
        return this.isVertical() ? false : other.crosses(this);
      }
      const x = this.isVertical()
        ? this.node1.x
        : f(f(other.intercept() - this.intercept()) / f(this.slope() - other.slope()));
      const y = f(f(other.slope() * x) + other.intercept());
      return (
        x >= Math.min(this.node1.x, this.node2.x) &&
        x <= Math.max(this.node1.x, this.node2.x) &&
        x >= Math.min(other.node1.x, other.node2.x) &&
        x <= Math.max(other.node1.x, other.node2.x) &&
        y >= Math.min(this.node1.y, this.node2.y) &&
        y <= Math.max(this.node1.y, this.node2.y) &&
        y >= Math.min(other.node1.y, other.node2.y) &&
        y <= Math.max(other.node1.y, other.node2.y)
      );
    }

    // Edge.equals: the same two ends, in either order.
    sameEnds(other) {
      return (
        (this.node1 === other.node1 && this.node2 === other.node2) ||
        (this.node1 === other.node2 && this.node2 === other.node1)
      );
    }

    // Edge.getAnotherNode(MultiNode).
    otherSide(multiNode) {
      return multiNode === this.node1.multiNode ? this.node2.multiNode : this.node1.multiNode;
    }

    // Edge.shorten: the SHORT player's move, an edge contraction.
    shorten() {
      if (this.shorted) return;
      this.shorted = true;
      this.node1.multiNode.connect(this.node2.multiNode);
    }
  }

  // Graph.java.
  class Graph {
    constructor(width = 100, height = 100) {
      this.nodes = [];
      this.multiNodes = [];
      this.edges = [];
      this.width = width;
      this.height = height;
      this.start = null;
      this.finish = null;
    }

    addNode(node) {
      this.nodes.push(node);
      this.multiNodes.push(node.multiNode);
    }

    addEdge(edge) {
      if (this.edges.some((other) => other.sameEnds(edge))) return false;
      this.edges.push(edge);
      edge.node1.edges.push(edge);
      edge.node1.multiNode.edges.push(edge);
      edge.node2.edges.push(edge);
      if (edge.node1.multiNode !== edge.node2.multiNode) {
        edge.node2.multiNode.edges.push(edge);
      }
      return true;
    }

    // The CUT player's move, an edge removal.
    removeEdge(edge) {
      if (!removeFrom(this.edges, edge)) return;
      removeFrom(edge.node1.edges, edge);
      removeFrom(edge.node1.multiNode.edges, edge);
      removeFrom(edge.node2.edges, edge);
      removeFrom(edge.node2.multiNode.edges, edge);
    }

    // Graph.shortestPath, a breadth-first "wave". The result lists the edges
    // from the far end back to the near end, as the Java Path does; null when
    // there is no path, and also when both ends are the same multinode.
    shortestPath(from, to) {
      for (const multiNode of this.multiNodes) multiNode.mark = 0x7fffffff;
      let front = [from];
      from.mark = 0;
      while (front.length > 0) {
        const next = [];
        for (const current of front) {
          for (const edge of current.edges) {
            if (!edge.enabled) continue;
            let reached = edge.otherSide(current);
            if (reached.mark > current.mark + 1) {
              reached.mark = current.mark + 1;
              reached.pathEdge = edge;
              if (reached === to) {
                const path = [];
                while (reached !== from) {
                  path.push(reached.pathEdge);
                  reached = reached.pathEdge.otherSide(reached);
                }
                return path;
              }
              next.push(reached);
            }
          }
        }
        front = next;
      }
      return null;
    }
  }

  Object.assign(GG, { Node, MultiNode, Edge, Graph });
})((globalThis.GraphGame ??= {}));
