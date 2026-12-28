# Algorithm analysis

## The game

A graph with two marked nodes. SHORT moves first and *contracts* an edge: its
ends become one node for good. CUT *removes* an edge. SHORT wins when the two
marked nodes have become one, CUT when no path joins them. Somebody always
wins: each move uses up one edge.

The Shannon switching game is solved: A. Lehman gave a winning strategy based
on spanning trees in 1964. Graph Game does not use it, and neither does this
port: its computer player is a heuristic, and is kept as one.

## Board generation

1. A field of 150 by 100 units. The start node is drawn in 3..20 by 3..20.
   The finish node is drawn with its bounds reversed (`rnd(147, 130)`), which
   in practice gives 131..146 by 81..96.
2. 58 more nodes at random free spots. Each node blocks a square reaching 10
   units each way.
3. For each node in turn, a wanted number of edges is drawn between the two
   preset values. The nodes that are not yet full are sorted by rounded
   distance with a hand-written quicksort, and edges are tried nearest first.
4. An edge is accepted if it crosses no edge it shares no end with and touches
   no square of side 6 around another node.
5. If some node ends with fewer than two edges, the whole board is thrown away.

Details that change the result, all kept:

- The first candidate is always skipped. It is normally the node itself, but
  when the node is already full it is its nearest neighbour.
- A node that already has enough edges still takes the next valid one, so the
  maximum is a target, not a cap.
- Equal distances are ordered by the quicksort's own swaps. A different sort
  gives different boards.

### Presets and what they give (1,000 boards each)

| Level | Edges per node wanted | Edges | Mean degree | Edges from A to B | Boards with a crossing | A and B apart |
|---|---|---|---|---|---|---|
| 1 | 3 | 90.0 | 3.0 | 11.1 | 0.4% | 0.2% |
| 2 | 3 to 4 | 113.4 | 3.8 | 9.5 | 0.5% | 0% |
| 3 (default) | 3 to 5 | 128.9 | 4.3 | 8.6 | 1.3% | 0% |
| 4 | 4 to 6 | 146.2 | 4.9 | 7.3 | 3.1% | 0% |
| 5 | 4 to 7 | 151.6 | 5.1 | 6.6 | 4.2% | 0% |

(`node tools/stats.mjs`)

## Crossing test and numerical precision

`Edge.crosses` writes both segments as `y = kx + b` in Java `float`, finds the
`x` where they meet and checks that the point is inside both boxes. A vertical
segment has its own branch; two vertical segments never cross.

The test is **not symmetric**. A horizontal segment has a box of zero height,
so the computed `y` must be exact: through one segment's equation it may be,
through the other's it may miss by one rounding step. The generator asks only
one way round, so a sloping edge is sometimes drawn across a horizontal one
(last but one column above). Example: `(134,21)-(132,46)` against
`(122,33)-(145,33)`. The rules do not care whether the graph is planar.

The same arithmetic in double precision gives different boards, so the port
rounds every step with `Math.fround`.

## Boards where A and B start apart

The generator asks two edges of every node but never checks that the graph is
connected. About 2 in 1,000 boards of level 1 have A and B in different
pieces. SHORT still moves first, and CUT wins at once. The original does the
same.

## Contraction and removal

A node belongs to a *multinode*. Contracting an edge merges two multinodes:
the node lists are joined, and the second one's edges are appended to the
first one's list. Edges that are now internal **stay** in that list, and the
computer player counts them. Removing an edge takes it out of the graph and of
the lists of both its ends.

Because SHORT may contract an edge whose ends are already joined, and CUT may
remove such an edge, a move can be wasted. The original allows it.

## Reachability and shortest paths

A breadth-first search over multinodes, following each multinode's edges in
list order. The first path found wins, so list order decides between paths of
equal length.

## The computer player

Both sides use one evaluation: how central is each edge among the short paths
from A to B.

1. Collect up to **128** paths, shortest first.
2. For each path of length L, add 1/L to each of its edges, or 3/4 of that
   when the edge ends in a "narrow way": a multinode, other than A's and B's,
   listing at most two edges.
3. A path of length 1 means a move that decides: that edge gets infinity and
   the search stops.
4. Play the edge with the highest value. The first one in creation order wins
   a tie.

The paths come from a variant of **Yen's algorithm**. For each node of the
last accepted path it blocks the first part of that path, blocks the next edge
of every known path with the same beginning, and searches again. The textbook
algorithm blocks only the edges of *accepted* paths; this one blocks those of
waiting candidates too, so it never produces a duplicate but can miss some
short paths. Replacing it with the textbook version changes moves, so it is
not replaced.

There is no look-ahead and no randomness: the same board gives the same move.

### Strength (40 games per cell, joining side wins)

| Level | computer joins, computer cuts | computer joins, random cuts | random joins, computer cuts |
|---|---|---|---|
| 1 | 0 | 40 | 0 |
| 2 | 8 | 40 | 0 |
| 3 | 38 | 40 | 0 |
| 4 | 40 | 40 | 0 |
| 5 | 40 | 40 | 0 |

The computer beats random play from either side. Against itself the board
decides: sparse boards go to CUT, dense ones to SHORT. In the one-player game
the person cuts, so levels 4 and 5 are the hard ones.

## Ordering: what depends on it

| Order | Decides |
|---|---|
| Nodes, as created | which node gets its edges first |
| Candidates, by the quicksort | which edges exist |
| A multinode's edge list | which of two equal paths is found |
| Paths, as found | which candidate is accepted next |
| Edges, as created | which of two equal values is played |

## Selection by proximity

A pointer position is rounded to whole graph units. For each edge: if the
angle at the pointer, towards the edge's two ends, is at least 90 degrees, the
distance is the perpendicular one; otherwise it is the distance to the nearer
end. The closest edge within 7 units (width / 20) is chosen; an edge SHORT
already owns never becomes the selection. See difference 1 in
[CODE-PROVENANCE.md](CODE-PROVENANCE.md) for the one change.
