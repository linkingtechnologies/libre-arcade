# The software archaeology behind nPush

This is nPush's own recovery story. For the philosophy shared by every game in this collection, see
[`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md).

## A terminal puzzle

David Richmond wrote nPush in 2008: walls, rocks, gold and dynamite drawn with the characters of a terminal, in one C++
file. Others sent patches and levels, and it reached the package collections of several systems, which still build the
release 0.7 of that July.

## The version that was never released

The repository went on for a little while after 0.7. It gained a nineteenth level, walking with the mouse, and a layout
that fits a terminal of 80 by 24. No version 0.8 came out. The last commit, in February 2011, changes the project page: it
says that a game site would like to include nPush, that this needs a JavaScript version, and asks whoever is interested to
write. This port follows the repository, not the release.

## Running it without a terminal

The program uses a small part of curses. `tools/oracle/` provides that part on a screen kept in memory, so that the
unchanged source compiles into a program that reads its keys from a file and writes every screen out. The port is a
translation made function by function, where each place in which the original waits for a key became a `yield`, and the two
can be compared screen by screen.

A stand-in could be wrong in the same way as the port. So its drawing calls were also repeated on the real ncurses library,
and the screens read back from it: they are the same.

## What the comparison found

Running over random input, the original stopped on an assertion: a mouse click outside the level makes it read past the end
of its map. The port ignores such a click. The comparison also found a corner of the original in which a click made while
choosing a key binds the mouse button itself to that action; the port follows it, though its page never sends one.
