# Code provenance (port map)

All original sources are in `reference/graphg-1.1a/src/kryshen/graphg/`, are
copyright 2001-2010 Mikhail Kryshen and are licensed GPL-3.0-or-later. The
JavaScript modules keep that copyright and licence.

**Verification level: executable oracle** (the strongest in this collection).
The unmodified Java classes are compiled and run headless by
`test/oracle/OracleHarness.java`, and the port is compared with what they do.
Figures are in [QA-REPORT.md](QA-REPORT.md).

## Routine by routine

| Java | JavaScript (`public/src/`) | Adaptation |
|---|---|---|
| `Node` (constructor, `distTo`) | `graph.js` `Node` | `Math.round((float) Math.sqrt(..))` kept with `Math.fround`. Object identity replaces `equals`: coordinates are unique in a graph. |
| `MultiNode.connect` | `graph.js` `MultiNode.connect` | Same list order. Edges that become internal stay listed. |
| `Edge.isVertical`, `getK`, `getB`, `crosses` | `graph.js` `isVertical`, `slope`, `intercept`, `crosses` | Every single-precision step rounded with `Math.fround`. |
| `Edge.equals` | `graph.js` `sameEnds` | |
| `Edge.getAnotherNode(MultiNode)` | `graph.js` `otherSide` | |
| `Edge.shorten` | `graph.js` `shorten` | The `connectedEdges` lists are not kept (nothing in the game reads them). |
| `Graph.addNode`, `addEdge`, `removeEdge` | `graph.js` `Graph` | `addNode` drops the "replace an equal node" step, which never applies. |
| `Graph.shortestPath` | `graph.js` `shortestPath` | A `Path` is an array in the same order (far end first). |
| `GraphGenerator.createNodes`, `addNode` | `generator.js` `createNodes` | Guard against an endless loop (difference 3). |
| `createEdges`, `createEdgesFor`, `isValidEdge` | `generator.js`, same names | Unchanged, including the skipped first candidate and the reversed bounds of the finish node. |
| `quickSortNodes`, `rnd` | `generator.js` `sortByDistance`, `rnd` | Unchanged. The random source is a parameter. |
| `Game.SettingsPane.actionPerformed` (difficulty) | `generator.js` `PRESETS` | The five value pairs. |
| `ComputerPlayer.handlePath` | `ai.js` `handlePath` | `float` arithmetic kept. |
| `ComputerPlayer.ien` | `ai.js` `evaluate` | The `marked` flag of a path is a `Set`. No debug animation. |
| `ComputerPlayer.findEdge` | `ai.js` `chooseEdge` | |
| `ComputerPlayer.run`, `Player.done`, `GraphCanvas.nextTurn` | `rules.js` `applyMove`, `winner`; `match.js` `Match` | No threads. |
| `HumanPlayer.mouseMoved` | `rules.js` `nearestEdge` | Difference 1. |

## Differences in behaviour

| # | Difference | Why |
|---|---|---|
| 1 | In `nearestEdge` the value under the square root is not allowed below zero. | In the original a point lying exactly on an edge can give `NaN`, so that edge is not chosen (seen on 168 of 76,255 tested points, 0.22%; about 4% of edge midpoints). With a mouse the highlight from the previous pixel hides it. A tap has no previous pixel. |
| 2 | A click or tap plays the edge found at that point. Touch shows the choice first and asks for a second tap; the keyboard can also choose. | The original plays whatever is highlighted, which stays highlighted when the pointer moves away: a click on empty space plays it. That is unsafe on a touch screen. |
| 3 | If the node placing can find no free spot, it starts again. | The original would loop for ever. Runs that end are unaffected. |
| 4 | Multinodes of rejected boards are not carried over. | The original leaves them in a list, where nothing reaches them. |
| 5 | The computer replies after 550 ms on a timer. | The original uses a thread and no visible pause. |
| 6 | The field keeps its proportions and turns on its side on a tall screen. | The original stretches 150 by 100 units into a fixed 439 by 247 pixel window. Only the drawing changes. |
| 7 | Added to the drawing: the last cut as a dashed trace, the winning route, the points already joined to A or B in colour, a result panel. | Presentation only; no rule or decision depends on them. |
| 8 | Against the computer, the joining side is labelled "Computer" instead of "Short". The clock also stops while a dialog is open or the tab is hidden. | Presentation. |

## Kept although odd

See [ALGORITHM-ANALYSIS.md](ALGORITHM-ANALYSIS.md): the crossing test that is
not symmetric, boards where A and B start apart, the variant of Yen's
algorithm, the distance used by the selection routine.

## Not ported

`Applet`, `AboutPane`, `NICButton`, `RenderingManager`, `ResourceLoader`,
`res/ResourceBuilder`, the AWT layout in `Game` and the drawing in
`GraphCanvas` (the interface is new); `Node.addConnectedNodes`,
`addLinkedNodes`, `addConnectedLinkedNodes`, `Edge.swapNodes`, `incidentNode`,
`toString`, `GraphGenerator.limit`, `limitPoint` (unused by the game).

The original opened on its About panel. A title screen written for this version
takes that place, with the lettering cut from `0200about.gif` as
`public/title.png`. The other skin pictures are not reused.

## New code

`public/index.html`, `style.css`, `src/app.js`, `src/i18n.js`, `scripts/`,
`tools/`, `test/`.
