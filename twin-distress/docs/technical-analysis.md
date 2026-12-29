# Twin Distress: technical analysis

About `reference/twind-1.1.0/twind.c`. The correspondence with the port, function by function, is in
[specs/port-map.md](../specs/port-map.md).

## Structure

One C file of about 4,100 lines on SDL 1.2, with SDL_image for the pictures and SDL_mixer for the audio (which can be left out when
building). State is kept in a few global structures. Menus, levels and dialogs are loops that read input themselves.

## Board and levels

- The board is 10 by 10 inside a 12 by 12 array; the outer ring is always empty, so a path may go around the outside.
- Each level starts with ten blocks of each of ten colours, shuffled by swaps of random pairs.
- The clock has 156 ticks. A tick lasts 770 ms on the first level (about two minutes in all), then 690, 620, 560, 500, 450, 410,
  370, 340, 310 and 290 ms, and 10 ms less for every level after that.

## Joining two blocks

`legal_move` is a depth-first search from the second block back to the first, limited by the number of turns. The order in which it
tries the four directions depends on where the other block lies. A comment in the code says it "WILL NOT always be the shortest
path". The port keeps the same search and the same order, because the path it finds is visible on screen and, with gravity or on
Hard and above, decides when the blocks leave.

Before searching, a pair side by side is removed at once, and a block with all four neighbours occupied is rejected.

## Hard and above

Removed pairs are remembered. A wrong move shuffles that list and puts one pair back, first exchanging colours if the two cells no
longer match. With gravity on, putting a block back moves the column again. On Very Hard and Insane the colours of the blocks left
move among themselves every 15 to 20 seconds.

## Score

One point per pair, one per tick left, a bonus for pairs of one colour in a row (5, 10, 15, 25), and 50 points for a level without a
wrong move, growing by 10 per level in a row.

## Confirmed defects

| Defect | Effect | In the port |
|---|---|---|
| Restoring the options file sets the turn limit to 2 whatever the skill | Easy loses its third turn | Fixed |
| `erase_path` can meet an entry already erased with the same block number | Reads `grid[-1]`, outside the board | Entry skipped |
| The shuffle timer ignores the pause | Very Hard and Insane can shuffle during a pause | Kept |
| The read me says half of the Insane blocks are L and half R | Each block is drawn independently | Kept as the code does |
| A comment says the shuffle comes every 20 to 25 seconds | The code uses 15 to 20 | Kept as the code does |

## How it was run

The file was compiled with gcc against stand-in SDL headers in `tools/oracle/`: a clock set by the test, a list of commands instead
of events, and for the pictures a block of memory instead of the screen. Only two functions are renamed by the build script, the
game-over and high-score screens, so that the harness can replace them. `tools/compare.mjs` compares states and
`tools/pixels.mjs` compares pictures. Results and limits are in [specs/port-map.md](../specs/port-map.md).

## Notes on the port

- The random generator and the clock are passed to the engine, so a game can be repeated exactly.
- All timers wrap like the original's unsigned 32-bit numbers, which the penalties rely on.
- The bitmap fonts hold ASCII only. For Italian, an accented letter is the base letter with the grave accent of the same font above
  it, and the accented i has its dot cut off.
