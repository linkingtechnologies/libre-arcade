# The software archaeology behind KWappen

This is KWappen's own recovery story. For the philosophy shared by every game in this collection, see
[`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md).

## A magazine disc as the archive

Jens Schulz published KWappen from a page that is gone. Version 1.1.5 also survives on the cover DVD of Linux Format 58, kept by the
Internet Archive, with its source tarball, two source packages and binaries for Mandrake and SuSE.

## A game inside a paint event

Much of the game happens while the window is painted: `paintEvent` moves the stone, adds the computer's one, checks the end and
asks to be painted again. The port keeps that as `paint()`, so that random numbers are drawn in the same order.

## The original as judge

The C++ file compiles unchanged against some 150 lines of stand-ins for Qt and KDE. Driven side by side with the port it showed
what reading alone only suggested: stones left above a gap in a very tall column, and a loop that never ends.

## Pictures that could not travel

The stones carried the real arms of the sixteen German Länder, and the first background a starship from a television series. The
game keeps its name and its structure (four suits, two pairs easy to confuse) with sixteen arms that belong to nobody: a teapot, a
snail, two owls, a lighthouse.

## What was not recovered

A release after 1.1.5, and a source repository. The Internet Archive still lists the author's page and earlier versions; the
details are in [`docs/upstream-history.md`](docs/upstream-history.md).
