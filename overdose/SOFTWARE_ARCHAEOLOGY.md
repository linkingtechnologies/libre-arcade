# The software archaeology behind Overdose

This is Overdose's own recovery story. For the philosophy shared by every game in this collection, see
[`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md). The evidence is in [`docs/m0-report.md`](docs/m0-report.md) and
[`specs/port-map.md`](specs/port-map.md).

## Shareware, then public domain

In 1996 Matthijs Hollemans released Overdose as shareware for the Amiga, with levels of his own and of three friends. In January
1999 the Amiga Community Source Project asked him for the sources of what he had put on Aminet. He sent them, with a note that
made the program, its sources and all related data public domain.

## A source that is not text

Blitz Basic II saves programs in a tokenised form: names, strings and comments are readable, keywords are two-byte codes. The
110 codes of this program were clear from what surrounds them, so no detokeniser was needed. `tools/dump-source.mjs` prints the
source with its line numbers.

## Reading the files as they are

The page uses the original pictures, shapes and sounds byte for byte. It opens them itself: ILBM pictures, the shape format of
Blitz, 8SVX samples and an OctaMED module for the title tune. The source archive is LHA, read by `tools/lha.mjs`.

## The original as judge

The released program runs in FS-UAE with the free AROS ROM, on a virtual screen, with a script for a mouse. The same clicks go to
the port, and the boards are compared cell by cell, then the screens pixel by pixel. For the sound the emulator writes what it
plays to a file.

## What the comparison turned up

The colours of the port were a shade off, because the Amiga shows 12 bits of them and the palette files hold 24. The paused
screen differed by 16 pixels: the original copies the pointer of the frame before along with the picture. Both are now as the
original.

Some things that look like slips are the original's and stay: bombs are ignored when the two boards are compared, the pointer
stands still for a fifth of a second after a move, and on the letter boards a click types the last letter pointed at, wherever it
lands.
