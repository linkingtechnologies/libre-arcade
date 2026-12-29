# Software archaeology: a 1990s Pente

See also the collection's [SOFTWARE_ARCHAEOLOGY.md](../SOFTWARE_ARCHAEOLOGY.md).

William Shubert wrote Pente for Unix to study game algorithms and to learn X.
It had an X11 window, a curses screen, a plain text mode, play over the
network and three languages. Its last release is from 2001; Debian still
packages it.

The computer player is unusual. It does not run a textbook alpha-beta search:
it scores single moves, looks a few replies ahead, and at the higher levels
digs into only the most promising lines. The author's help page says he meant
to replace it.

## What the port found

- One test in the evaluation has a parenthesis in the wrong place, so it is
  always true. The port keeps it: the program plays with it.
- A double threat of threes by the opponent is scored as a double four.
- If every move loses at level 1, the unsigned level counter wraps and the
  program never answers. The port returns a move instead.
- A full board has no draw: the port declares one.
- The author's self-test (`pente -perf`) expects a game of 34 moves and gets
  30 with today's compiler. The cause was not found.

## How it was checked

The unchanged C sources still compile. `tools/oracle/` asks them and the
JavaScript for the move in the same position with the same random seed, and
compares the board, the captures, the move and the next random number. No
difference in 8,000 positions at levels 1-4, 400 at level 5, 80 at level 6 and
24 at level 7. 300 of those answers are kept in the tests.

The X11 and curses interfaces were never run, and the page is a new one.
