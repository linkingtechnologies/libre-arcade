# XDémineur: archaeology

In 1993 Marc Baudoin, at ENSTA in Paris, wrote a minesweeper to learn Xlib. The
name joins the X of X11 to "démineur", French for minesweeper.

## Two programs with the same name

**1.1** is the student's work: comments and identifiers in French (`tableau`,
`decouvre`, `marque`, `ouvre`), a large ASCII drawing at the head of every file,
XBM bitmaps in colour and black-and-white variants, three random generators to
choose from at build time. The `TODO` dreams of a score file and a "triche de
Cyril" (Cyril's cheat).

**2.x** (1998) is the work of the same author five years later: code in English,
split between rules and interface, sources under CVS, XPM pixmaps, standard X
options (`-geometry`), a timer that stops when the window is hidden. The initial
opening, previously an option, becomes the normal behaviour. The options for rows
and columns disappear in favour of the geometry.

## The Debian detour

Mark Baker packaged 1.1 in 1997 without managing to reach the author. In January
1998 he added Toni Giorgino's "flood", written with names in Italian
(`orlatura`, `metti_bandiera`, `scopri_orlo`): a small solver triggered by a key.
A few days later 2.0 came out. When Debian moved to 2.1.1, in 2001, the flood
was not carried over.

## What is lost

- Version 1.0.
- The 2.0 archive (the README remains).
- The original archive `xdemineur-1.1.tar.Z` from `ftp.x.org`: the one preserved
  is Debian's `.orig.tar.gz`, with dates of 1997.

## What remains

The 2.1.1 source can still be downloaded from the author's site, builds today and
behaves as described in `technical-analysis.md`. Debian has distributed it since
1997.
