# QA report, 1.0.0-rc.1 (2026-12-28)

Windows 11, Node 24.20.0, OpenJDK Temurin 11.0.16.1, Edge 159, Chrome 159.

## Automated tests (`npm run check`)

ESLint clean; 27 tests pass: replay of the original's recorded output (5),
properties of boards and rules (12), the frozen original, licences, texts and
page (7), plus the check that the fixtures are complete and the two helper
files Node also counts.

## Comparison with the Java original (`npm run oracle`)

The 16 Java files under `src/` are compiled unmodified, with a harness that seeds `Math.random` and calls them headless.

| Comparison | Cases | Result |
|---|---|---|
| Segment crossing and rounded distance | 200,000 | identical |
| Boards: every node, every edge in order, shortest path | 5,000 (all five presets) | identical |
| Whole games: computer against computer, or against seeded random moves on either side; after every move the path and the winner | 600 games, 18,334 moves | identical |
| Computer decisions in those games: chosen edge and every edge value, bit for bit | 13,305 | identical |
| Arbitrary non-planar graphs with contracted edges: decision, values, path | 4,037 | identical |
| Edge selection on every point of the field | 5 boards, 76,255 points | identical but for 168 points, all lying exactly on an edge (the deliberate change) |

"Identical" is for the cases run. It is strong evidence, not a proof of
equivalence for every input.

Statistical properties of the boards follow from their being identical for the
same random numbers; the figures are in
[ALGORITHM-ANALYSIS.md](ALGORITHM-ANALYSIS.md). No comparison of two unseeded
runs was made.

## Is the comparison able to fail?

Ten faults were put into copies of the port, one at a time; the recorded
fixtures caught all ten: narrow-way weight 0.76, values in double precision,
127 paths, textbook Yen blocking, ties to the last edge, `Array.sort` instead
of the original quicksort, double-precision geometry, not skipping the first
candidate, a different condition in the distance formula, dropping internal
edges after a contraction. The last one is caught by a single synthetic case.

## In the browser (`npm run browser-check`), Edge and Chrome

16 of 16 checks in each, with trusted mouse, touch and key events, the page
opened from disk and name resolution switched off: the title screen comes first,
with its lettering, and fits an upright phone; a whole game against the
computer; a whole two-player game by touch in Italian; keyboard play; first
tap only previews and the board does not move before the second; no page
scrolling at 1024x720, 390x844 and 844x390; rules dialog; no script errors.

## Speed

Node, over 60 boards per level: board generation median 8 to 16 ms, at worst
130 ms; computer move median 10 to 18 ms, at worst 160 ms. On a busier run,
medians near 30 ms. Not measured on a phone.

## Faults found and fixed while testing

| Fault | Fix |
|---|---|
| With the title screen added, the pointer crossing the empty board before the first game raised a script error | board events ignored until a game exists |
| A tap exactly on a link could miss it (inherited) | square root clamped, difference 1 |
| On a phone the confirm button pushed the board, so the second tap could land elsewhere | footer of fixed height |
| The language button could not be reached behind the first dialog | a second one inside it |
| On a phone held sideways the Start button was below the fold, and the board small | sticky dialog buttons; bars in a side column |
| Opened from disk in Edge the page stayed blank for about 35 s: the protocol-relative analytics address was looked up as a network share | address written with `https:` |

The last one is a departure from the snippet used across the collection.

## Not tested

- Firefox (not installed), Safari, iOS.
- Real phones and tablets: sizes and touch were emulated.
- Screen readers. The board can be played from the keyboard, but links are not
  announced, so it is not usable without sight.
- Play by people: difficulty and feel were not judged.
- Analytics counting, and GitHub Pages (nothing was published).

## Known limits, inherited and kept

- About 2 in 1,000 level 1 boards start with A and B unconnected: the joining
  side moves once and loses.
- Some boards (0.4% at level 1, 4.2% at level 5) show two links crossing.
- The computer can only take the joining side.
