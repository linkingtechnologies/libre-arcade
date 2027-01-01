# SourGumdropK: M0 report

Date: 2026-12-30. Scope: whether SourGumdropK can enter Libre Arcade. No porting code was written.

## Verdict

**GO** (proposed; the maintainer decides). The licence is clear, the source is complete in one file, no browser version or
successor was found, and the original's solver runs and agrees with all 200 built-in puzzles.

## The program

A Kakuro (cross sums) playing and solving program by Rod Gerstad, written in Python 2 with Tkinter. Version 2.10, dated
2011-05-19. It offers 200 built-in puzzles, lists of the possible combinations for each sum, hints for a series of solving
methods (fifteen, by the author's count), error checking, undo, colouring of cells and candidates, puzzle entry, saving and
loading, and a difficulty display.

## Licence

GPL version 2 **or later**. Evidence: the program's own About text in `SourGumdropK.pyw` ("either version 2 of the License,
or (at your option) any later version") and `Copyright (C) 2008-2011 Rod Gerstad` in its header. The description file
(`SourGumdropK_pad_file.xml`) says GPL for distribution and EULA, although its "program type" field says Freeware, which is
what some download sites repeat. The archive has no separate `COPYING` file.

The puzzles and the two icon files are part of the same distribution. The files do not say how the puzzles were made.

## Source

`SourGumdropK.zip` (74,652 bytes, SHA-256 `70288e03e8c4b12686cf0d758493814859ad4a42ef1815002fe43f924ed2f2df`), from the
[Wayback Machine copy of 2012-03-04](https://web.archive.org/web/20120304144659id_/http://sourgumdrop.org.uk/pad/SourGumdropK.zip).
It is kept unchanged in `reference/`, with checksums. Four files: the program (11,190 lines), the description file and the
icon as `.ico` and `.png`.

## Abandonment

Checked on 2026-12-30: web search, GitHub repository and code search, itch.io search, AUR, Debian sources, SourceForge. No
browser version, port, fork or newer version was found. `sourgumdrop.org.uk` no longer answers. An AUR package of another
program by the same author, Minestein, notes that the home page expired.

## The original under test

No Python 2 is installed here. The puzzle table, hints, cells and solver (lines 1 to 5,889) were run under Python 3 with
changes made in memory only: debugging `print` statements removed, GUI imports removed, Python 2 integer division kept.

- The solver solves all 200 puzzles, and each result equals the stored solution. 195 need no guessing, 5 do.
- A separate check of our own, which runs none of the program's code: no strip repeats a digit, and every puzzle has exactly
  one solution.
- All 200 puzzles have the same layout: 7x7 cells plus the clue row and column, 13 of the 49 blocked. Other layouts can only
  come from the puzzle entry screen.
- The list is ordered by a stored number from 20 to 100.

The window was **not** run, so no picture of the original exists yet. A copy converted by Python 3.12's `lib2to3` parses,
which suggests the window can be run for the picture comparison; this was not tried.

## What a port involves

- About 5,600 lines of model and solver (puzzles excluded), to be translated function by function so that hints and ratings
  stay the same.
- About 5,300 lines of Tkinter window code (board, dialogs, settings, saving), to be redone for the page.
- Randomness (`shuffle`, `randint`, `randrange`) must be controlled in both programs for the oracle.
- The original is mouse only: no key bindings were found. Left click removes a candidate and right click sets the answer, so
  touch needs a long press or a mode switch, and keyboard play would be an addition of ours.
- Not to be carried over: the menu entry that uninstalls the program (it deletes its data folder and its own file), and the
  files in the home folder (browser storage instead).

## Choices for the maintainer

1. **Features.** Recommended: everything a player uses (puzzles, combinations, hints, checking, undo, colouring, puzzle entry,
   saving, difficulty), without the appearance settings dialog. Smaller: puzzles, combinations, checking, undo and hints only.
2. **Look.** Recommended: the original's board, colours and candidate pads, arranged to fit a phone. Alternative: a new design.

**Decision (2026-12-30).** Complete, like the original: every game feature and the original look, without the appearance
settings.
