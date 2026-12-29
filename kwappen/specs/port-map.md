# KWappen 1.1.5 to JavaScript

Source: `reference/kwappen-1.1.5/src/kwappen.cpp`.

**Level of verification: 1, executable oracle**, for the logic: rules, mouse and key handling, the status machine, `rand()` and
the insertion of records. The page around it has no original to be compared with.

## Functions

| C++ (`Kwappen`) | JavaScript (`public/src/engine.js`) | Notes |
|---|---|---|
| `random_color`, `random_column` | `randomColor`, `randomColumn` | Same draws, same order |
| `set_random` | `seed.js`, and `main.js` | The seed comes from the text of `ctime()` |
| `start_turm` | `startTurm` | |
| `turm_farbe` | `turmFarbe` | |
| `draw_turmset` | `drawTurmset` | |
| `set_computer` | `setComputer` | |
| `vier_shrink` | `vierShrink` | |
| `column_shrink` | `columnShrink` | |
| `turm_copy`, `turm_shrinking` | `turmCopy`, `turmShrinking` | |
| `turm_reduce` | `turmReduce` | |
| `turm_reverse` | `turmReverse` | |
| `three_light` | `threeLight` | |
| `ende_check` | `endeCheck` | |
| `paintEvent` (logic only) | `paint` | `repaint()` is a nested call, as in Qt 3 |
| `mousePressEvent` | `mousePress` | In the coordinates of the 640x680 window |
| `rotateColumns`, `keyPressEvent` | `rotate`, `key` | |
| `swapComp` | `swapStone` | |
| `countSeconds` | `tick` | Every 500 ms |
| `newGame` | `newGame` | |
| `background_1`, `background_2` | `setBackground` | |
| `autoShrink` | `toggleAutoShrink` | |
| `testHighscore`, `writeHighscore` | `place`, `insert` (`highscore.js`) | |
| `HighscoreEdit::getHighscore` | `nextGame`, and `main.js` | |
| `setTextBox` | the help of the page | |

`turm[12][4]` and `turmcpy[12][4]` are one block of 96 bytes, as they are in the C++ object.

## Quirks kept

- **A turn with no move.** A stone may be put back on its own column (the manual says so), and a column of one can be reversed.
- **Stones left above a gap.** `turm_shrinking` does not clear the top of a column. When the height before a removal plus the
  stones removed is more than 12, a copy of a stone stays above an empty place. It is not drawn and not counted, it can still be
  clicked, and it comes back into the column when stones reach it or the column is reversed.
- **Changing the background changes the turn.** F1 or F2 sets the status back to "pick a stone". During the short delay it keeps
  the columns unreduced, and just after the tenth stone it undoes the lost game (the computer then has no stone for that turn).
- **The lost game is announced one tick late**, which is what leaves room for the above.
- **Swap** only draws again until the stone differs from the one shown.
- **Rows** are checked from the bottom and the check stops at the first row with a gap.

## Differences from the original

| Difference | Reason |
|---|---|
| "Save options" is read back | The original writes `share/apps/kwappen_options.txt` and reads `share/apps/kwappen/kwappen_options.txt`: the saved option was never used. It does not change the game |
| Where the original loops for ever, the port goes on | Above row 11 nothing is moved, so two equal stones there are removed again and again and the program hangs. The port notices that a pass changed nothing, leaves the loop and checks the end of the game |
| Past row 23 a stone is lost | The original writes over its own variables there; what follows depends on the compiler |
| New coats of arms and backgrounds | See `PROVENANCE.md` |
| Records and the option in the browser's storage; names up to 19 characters | No files; the original reads the last name with `fgets(20)` |
| A game won with no place in the table is announced | The original started the next one in silence (it takes 50 records) |
| Keys N and H instead of Ctrl+N and Ctrl+H; no Ctrl+A, Ctrl+S, Ctrl+Q; the About box is the help | Browser shortcuts. Ctrl+H was bound twice, to the highscore and to Heraldry |
| The middle button does nothing | In the original any button but the right one placed the stone |
| Rules on a help screen, not beside the board | Room on a phone |

Both need a column higher than 11. The hang can happen in ordinary play, because a stone left above a gap makes such a column:
of the 95 games, 39 never touched the background (one of them was run on the original, which hung). All 184 games that passed row
23 had changed the background. These counts come from the generated players, not from people.

Added: touch, a keyboard cursor, Italian, scaling to the window, a `3` in the green mark, borders that tell the computer's stone
and the moved one apart without colour, a link to Libre Arcade.

## How it was checked

`npm run compare` (needs g++ and glibc; on Windows it uses WSL) compiles the unchanged `kwappen.cpp` against stubs of Qt and KDE
(`tools/oracle/stubs/kde_stub.h`), and feeds it the clicks, keys, button presses and timer ticks played on the port. After every
command it compares the status and counters, both 48-byte arrays, the twelve green marks, the `rand()` values drawn, the lost
messages and, after a record, the table file.

The games come from `tools/games.mjs`: players that click anywhere, players that try to win, one that stacks a column as high as it
can and one that keeps changing the background. A game stops being compared when a column passes row 23, or where the original
would hang (checked on two games, with and without a change of background: the original agreed up to the last command and had to
be killed after 60 seconds).

On 29 December 2026:

| | |
|---|---|
| Games | 50,000 (25,122 wins and 37,379 lost games: some go on after the first end) |
| Commands compared | 7,746,960 |
| Games that differ | **0** |
| Games with a stone left above a gap | 8,919 |
| Games with a column of 12 or more | 1,328 |
| Stopped before the end: a column past row 23 | 184 |
| Stopped before the end: the original would hang | 95 |
| Reached the command limit with no end | 615 |

`npm test` replays 40 recorded games (5,176 commands) without a compiler.

## Not checked

- The window as drawn: the original was never run with a real Qt, and its pictures are replaced.
- Paint events that a window system adds (uncovering a window): they can only make a waiting step happen sooner.
- The message boxes and dialogs staying modal is taken from the Qt documentation, not observed.
- The build assumes an x86 (signed `char`).
- Real phones and tablets, Firefox, Safari, screen readers.
