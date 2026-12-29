# The software archaeology behind XDémineur

This is XDémineur's own recovery story. For the philosophy shared by every game in this collection, see
[`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md). The details behind the statements below are in [`docs/`](docs/) (in
English).

## A minesweeper to learn Xlib

Marc Baudoin wrote it in 1993, a student at ENSTA in Paris, with French names and comments. In 1998, five years later, he
rewrote it in English with colour pixmaps as version 2; 2.1.1 of August 1999 is the last. The author still keeps the page and
the source online.

## Two branches

Debian packaged 1.1 in 1997 and added a small solver by Toni Giorgino, the "flood", which never went upstream. When Debian moved
to 2.1.1 in 2001 the flood was dropped. It has no licence of its own, so this port does not take it. Debian still maintains the
package, and its fixes are small; two of them are applied here.

## A bug kept out

In 2.1.1 a game could be lost and then declared won, when the last mine was uncovered with a wrong flag in place (Debian bug
136372). Debian's patch is followed.

## The original as judge

`tools/oracle/driver.c` drives the original `demineur.c` and compares the whole state after every command. For the pictures the
whole original program runs on a virtual X server, with the clock stopped to fix the random seed and one signal per second in
place of the timer. The comparison found no difference in 41 pictures.

## What was not recovered

Version 1.0, the archive of 2.0 and the original `xdemineur-1.1.tar.Z` of `ftp.x.org`.
