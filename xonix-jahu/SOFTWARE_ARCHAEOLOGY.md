# The software archaeology behind Xonix-Jahu

This is Xonix-Jahu's own recovery story. For the philosophy shared by every game in this collection, see
[`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md). The details behind the statements below are in
[`docs/`](docs/).

## A game for HP-UX, then for Linux

Jan Hubicka wrote the first XONIX in 1991 on HP-UX and revised it for Linux in June 1995. Debian packaged it as `xonix-jahu`,
because it already had another `xonix`, and removed it in 2004 as orphaned. The 1.1 archive is still on the author's server.

## What had to be settled first

The source header says "All Rights Reserved" and the program's messages say "shareware". The `README` of the same release grants
the GPL, version 2 or later, and ships its text. The grant is the specific statement, so the code can be ported
(`docs/license-audit.md`). Two files of the GIF loader, taken from another program, have no such grant and were left out of the
port.

## Porting a program that blocks

The C waits for keys inside loops, and moves everything from a timer signal that can itself wait for a key. In JavaScript the
loops became generators: each place where the C called `XNextEvent` is a `yield`. The rest keeps the original's names, order and
habits, including a first game that always places the balls in the same spot.

## The original as judge

`tools/oracle/` links the C program with a stand-in for Xlib, the timer and the clock, and prints every drawing call and the
state after every step. The port prints the same lines. A second tool draws those calls with a real X server at 8 bits, to check
the pixels of the circles, the lines and the text. The comparison found the uninitialised variable in `draw()`, where the colour
of a corner depends on the compiler.

## What was not recovered

The HP-UX version of 1991 and Debian's last upload, 1.1-16. A `xonix.tgz` listed on the tsx-11 mirror was not found. The Wayback
Machine did keep the sunsite file announced as version 1.0: it is byte for byte the 1.1 archive.
