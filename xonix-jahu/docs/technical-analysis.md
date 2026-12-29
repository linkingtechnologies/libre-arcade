# Xonix-Jahu 1.1: technical analysis

Line numbers refer to `xonix.c` in `reference/debian/xonix-jahu_1.1.orig.tar.gz`.

## Running the original

Built and played on 2026-12-29: Debian 12 under WSL, gcc 12.2.0, Xvfb, Xlib
and X server taken from Debian packages (SHA-256 checked against apt's index)
unpacked into a temporary folder and seen through a private mount namespace.
Nothing was installed on the system.

| Check | Result |
|---|---|
| Unmodified source | Does not compile: three `exit ()` calls with no argument (lines 232, 1410, 1416) |
| With `exit (1)` in those three places | Compiles, with 79 warnings under `-Wall` |
| 8-bit X server | Runs: title screen, play, trail, deaths, captures |
| 24-bit X server | Segmentation fault at start. The likely cause, from reading the code, is `koule()` asking for a 24-bit padded image (line 298). Not debugged. |

Needed at run time: the resource file `/usr/lib/X11/app-defaults/Xonix` (the
program exits without it) and the server font `10x20`.

Screenshots: [title](screenshots/original-title.png),
[capture](screenshots/original-capture.png) (19%).

**Observed:** title screen, two balls at level 1, trail, lives going down,
claimed areas with a bevel, percentage rising, status line.
**Read in the code only:** level completion, score, game over, GIF mode,
window resizing.

The sources are complete: everything the program includes is in the archive.

## The game

- **Single player.** No two-player mode, no high score table, no sound.
- **Field:** 80×50 cells of 10×10 pixels, plus one text line.
- **Control:** arrow keys. The marker moves only while the key is held
  (release sets `smer = 0`).
- **Clock:** a one-shot `SIGALRM` timer of 30 ms, re-armed after each tick.
  All game logic and drawing run inside the signal handler.
- **Start:** the field is completely free. There is no safe border: moving
  along the edge leaves a trail too.
- **Enemies:** balls only, moving diagonally. Two at level 1. There is no
  land-based enemy.

## Movement and collisions (`pohyb()`, lines 936-1084)

Everything lives in one byte grid, `pole`: 0 free, 253 claimed, 254 ball,
255 marker, 1-251 trail.

- A ball looks at its diagonal target and the two orthogonal neighbours. A
  marker or trail there costs a life, unless the marker stands on claimed
  ground.
- Any non-zero cell is a wall for a ball: claimed ground, trail, marker and
  other balls. A ball that bounces stays where it is for that tick.
- The marker dies on entering its own trail or a ball.
- After a death the trail is erased and the marker returns to the last claimed
  cell it left (`xs`, `ys`), or to the top left corner.

## Area capture (`kresli()` and `vypln()`, lines 756-817)

The line closes when the marker enters claimed ground **or is pushed against
the edge of the window**. Then each free region is flood filled (recursive,
4-connected). Every region with no ball in it is claimed, not only the smaller
one, and the trail is claimed too.

## Score and progression (`dalsi()`, lines 863-908)

- A level ends when more than the limit is claimed: 3000 cells (75%) at level 1.
- Score at level end: `limit / captures + claimed - limit`. Fewer and larger
  captures score more. No points are given during the level.
- Each level: one more ball, one more life, limit raised by 26 cells.
- Once the limit passes 3760 cells it returns to 75% and the tick halves.
- Start: `live = 5`, game over when it drops below 0.

## Points of archaeological interest

1. **The trail stores its own shape.** A trail cell holds
   `previous direction + 8 × current direction` (line 1022), and `draw()`
   turns that number back into two half segments, so corners join with no
   second data structure.
2. **Bevelled relief with dirty tracking.** `draw()` keeps a copy of the last
   drawn grid and a bitfield per cell to repaint only the edges and corner
   pieces that changed, recursing into the eight neighbours.
3. **A shaded sphere with no image file.** `koule()` computes each ball pixel
   from a highlight model and allocates colours from the 8-bit palette.
4. **Title made of the game's own pieces.** A 40×14 array places balls and
   markers to spell JAHUSOFT XONIX.
5. **Bresenham image scaling** of the background GIF to the window size.

## Defects and quirks found by reading

A conservative port has to decide on each one.

| Line | What happens |
|---|---|
| 383 | The nearest-colour search stores the distance where the index belongs |
| 400, 1426, 1454 | Balls are placed before `srand()`, so the first game starts from the same random sequence each run |
| 849 | The level screen shows "Up to limit" points as twice what is added |
| 940-1083 | Xlib and a nested event loop are called from a signal handler; the README says it "may crash sometimes" |
| 1113 | The modifier state is passed to `XLookupKeysym` as a key column, so arrows can fail with a modifier or lock on |
| 160-169 | GIF picker loops for ever in a folder with no GIF |

## Feasibility of a direct port

About 1,470 lines of C, one file of game logic. The grid, the movement, the
capture and the scoring translate function by function. What has to be
replaced:

| Original | In the browser |
|---|---|
| `SIGALRM` handler and blocking `pokus()` loops | A fixed 30 ms step and an explicit state machine. This is the one real restructuring. |
| Xlib rectangles, polygons, arcs, lines | Canvas with integer pixels |
| `koule()` palette sphere | Same formula into an `ImageData` |
| `10x20` server font | A bitmap copy of that font, or a plain monospace (to decide) |
| `random()` | A JavaScript copy of glibc's generator, so runs can be compared |
| `xgif*` | Not ported. Background pictures, if kept, use the browser's decoder. |

**Oracle:** level 1 is available. The original C can be compiled with a small
stand-in for X and the timer, fed recorded keys and a fixed seed, and its
`pole` grid compared tick by tick with the port. Frames can also be compared
with the 8-bit original pixel by pixel.

**An original game on the same mechanics** is also possible, since general
rules are not the protected part, but it is not needed here: the code is
redistributable.
