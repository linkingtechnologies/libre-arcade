# Xawele: the recovery

The rules of the collection are in the [root document](../SOFTWARE_ARCHAEOLOGY.md).

## Where it was

A 15 KB archive from 1995, still fetched by the FreeBSD port that nobody maintains. It needs a compiler, X11, Tcl 7.4 and
Tk 4.0, and it builds its own Tcl interpreter, `awelewish`, around four commands written in C.

## How it was brought back

The C files that hold the game compile unchanged with a current `gcc`: two small headers stand in for Tcl and Tk, and a
harness feeds the four commands. The script runs under today's Tcl/Tk, the one inside Python. So the port could be checked
against both halves of the program while each part was translated.

## What the program does that is kept

- **Choosing a level starts over.** The "Level" menu entries were written with the position of the moment they were built,
  the starting one. Choosing a level puts that position back, and the board shows it at the next move.
- **The end is not announced.** The script's own rules say so. When a row is left empty the remaining seeds are counted and
  the board empties. The page adds one line that says who won, outside the window.
- **A game may never end.** There is no rule against going round; start a new one.
- **The computer's first move is random**, the others are searched.
- **Deeper at the end.** A level is a number of half-moves (2 to 12), plus one for each of 20, 25, 30, 35 and 40 captured
  seeds that the game has passed.
- **The status line keeps saying "Your turn"** after the last move.
