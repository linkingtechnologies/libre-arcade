# Hnefatafl: M0 report

Date: 2026-12-31. Analysis only: no port code. What it left unchecked was settled by the port: see
[`specs/port-map.md`](../specs/port-map.md).

## Verdict

**GO.** The licence is clear for code, rule files and pictures, the program has not changed since 2014, the original runs from a command line and plays the same way every time, so a port can be checked move by move, and the collection has no tafl game. Two things weigh against it: many other hnefatafl games already run in browsers, and the computer's deeper levels are slow on the large boards.

## Identity

- "Hnefatafl" by Alexander Söderlund, with contributions by Alexander Dolgunin (search) and Damian Walker (rule files). C, with a command-line interface and an optional X11 window.
- Home: <https://gitlab.com/soderlund/hnefatafl> and <https://hnefatafl.se>. Releases 130527 to 140816.
- Source examined: `hnefatafl-master.tar.gz` from GitLab, 282,686 bytes, SHA-256 `192955359039b66f6ebe92935d5cc44c80cb1788a825431935ee7f0970b3c9cf`. All 263 files match commit `2611dcbef4df857f1d3d888b99b0c7e3270c937c` (2014-08-16).
- The downloads on hnefatafl.se ask for a password and were not used.

## Abandonment and other versions

- Last commit and last release: 2014-08-16. The two forks on GitLab hold no changes.
- No browser version, port or maintained copy of this program was found: GitHub repository and code search, web search, itch.io search. It is not in Debian. The AUR package named `hnefatafl-copenhagen` is another program.
- Other people's hnefatafl games are plentiful (27 itch.io results, 9 marked as playable on the web).

## Licence

**ISC**, in `LICENSE` and in the source headers. The manual and `CHANGES` (2014-06-17, "Everything is released under the ISC license") say that the contributors agreed and that it covers the other files too, so the rule files and the XPM pictures are included. `gleipnir`, the string library in the tree, is under the same notice. (GitLab labels the licence 0BSD; the text requires the notice to be kept, so it is ISC.)

## Name

"Hnefatafl" is the historical name of the medieval game and the program's own name. Trademark registers were not searched.

## The program

- Two players, each human or computer; the computer's depth is 1 to 1000 plies, 3 by default.
- 18 rule files: 7x7 to 19x19, Brandub, Tablut, Ard Ri, Tawlbwrdd, Alea evangelii, reconstructions by Damian Walker, and the Latrunculi and Petteia capture games.
- New game, load, save, undo, possible moves of a piece, change of rules; English and Swedish.
- Computer: alpha-beta search with iterative deepening, scored by material, nearness to escape squares and the king's mobility. No random numbers. Its transposition table is off by default (the author calls it faulty).
- While it thinks it shows progress as runes.

## Measurements

Built in WSL with GCC 12.2 and `-O2`. The text version was built without X and linked by hand (the makefile puts `-lm` before the objects). Both players were the program's computer, so these are its own games, one per case, since it always plays the same.

At depth 3, on every rule file with 20 seconds each:

| Boards | Result |
| --- | --- |
| 7x7 to 13x13 | 12 games finished; mean move under 0.25 s, worst 1.63 s |
| Latrunculi, Petteia (8x8) | stopped at 300 moves |
| Coppergate (15x15) | 44 moves in 20 s; worst 2.2 s |
| 19x19 (three files) | mean 1.6 to 6 s, worst 8.9 s |

Deeper searches:

| Depth | 7x7 and 9x9 | 11x11 | 13x13 and 19x19 |
| --- | --- | --- | --- |
| 4 | worst 2.3 s | mean 1.4 to 2.4 s, worst 9.3 s | 13x13 mean 2.1 s; 19x19 no first move in 40 s |
| 5 | worst 17 s on 9x9 | first move 36 s | not tried |

Strength, on Brandub, Tablut and the two 11x11 files:

- With the same depth on both sides (2, 3 or 4), every game that finished was won by the king's side.
- Attackers at depth 4 against the king at depth 2 took the king on Tablut and on one 11x11 file.

A port in JavaScript will be slower than this. It was not measured.

## What a port would take

- About 3,300 lines of C without comments and blank lines: board rules (1,440, `board.c`), rule-file reading and game state, lists, and the search. They become JavaScript, with the search in a Web Worker. The rule files can be used as they are.
- Levels: depth 1 to 3 on every board but the 19x19 ones, depth 4 perhaps on the small ones. To be decided from measurements of the port.
- Verification, strongest level: the original compiles and reads commands, so the port can be compared with it on legal moves, captures, endings and the computer's choice, for every rule file.
- Pictures: piece and square images exist in four sizes (20 to 50 pixels). A port would draw its own board around them.

## Not checked

- The X11 window: it builds and opens on a virtual display, but the screenshot came out black, so what it looks like has not been seen and pixel comparison is not established.
- The effect of each rule option; who moves first in each file.
- Real devices.
