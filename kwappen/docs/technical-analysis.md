# KWappen 1.1.5: technical analysis

Line numbers refer to `src/kwappen.cpp` (1,070 lines) in `reference/kwappen-1.1.5/`. The function by function
correspondence and the differences of the port are in [`../specs/port-map.md`](../specs/port-map.md).

## Shape of the program

One KDE 3 window of 640x680, fixed size (lines 45-47), with five push buttons and a menu bar. Three modal dialogs: the
table of records, the name entry, the heraldry list. A 500 ms timer (line 64).

## State

- `turm[12][4]`, rows by columns: 0 is empty, 1 to 16 a stone. *Turm* is German for tower.
- `turmcpy[12][4]`, the work copy of a removal pass, which follows it in the object.
- `status`, which drives everything:

| Status | Meaning |
|---|---|
| -1, -2 | New game, next turn: draw the computer's column |
| 0, 1 | Pick a stone, pick its column |
| 2, 3 | Move, or reverse a column |
| 4, 5, 6 | The short delay before removing |
| 7 | Check for the end |
| 8, 10 | Lost, then announce it |
| 9, 11, 12 | Won, enter the record |

## Rules as coded

- A stone's suit is its number modulo 4.
- A new game has four columns of six, with no two equal stones upon each other and no row of one suit (lines 113-138,
  311-324).
- Pairs: two equal neighbours in a column are removed (lines 225-250). Rows: four of one suit, from the bottom, stopping at
  the first incomplete row (lines 170-200). Passes repeat until nothing is found (lines 281-293).
- Lost with 10 or more stones in a column (line 338). Won when no column has a second stone (line 346).
- The German page of the author says a column with *more than* 10 stones loses. The code and the English page say 10 or
  more; the code is followed.

## Randomness

`set_random` (lines 84-97) seeds `rand()` from the characters of `ctime()`, once, at start. The draws decide the columns, the
computer's stone and its column.

## Logic inside painting

`paintEvent` (lines 390-597) moves the stones, adds the computer's one, checks the end, starts the next game and calls
`repaint()` again, which in Qt 3 runs at once. The number and order of random draws depend on this.

## Faults in the original

| Where | Fault |
|---|---|
| Lines 264-279 | The top of a column is not cleared after a removal; in a tall column a copy is left above a gap |
| Lines 225-250, 281-293 | Above row 11 nothing moves, so the loop can find the same pair for ever |
| Past row 23 | Writes beyond the two arrays |
| Lines 679 and 706 | "Save options" writes one path and reads another |
| Lines 1043 and 1056 | Ctrl+H is bound twice |
| Line 807 | No check that the record file still has 50 lines |

The first three need a column higher than 11. The port's treatment of each is in the port map.

## Running it

The program was not run with a real Qt or KDE. For the comparison, `kwappen.cpp` is compiled unchanged with g++ 12.2.0 and
glibc 2.36 (Debian under WSL) against `tools/oracle/stubs/kde_stub.h`, which stands in for the toolkit and draws nothing.
`-fsigned-char` keeps the behaviour of an x86 build.
