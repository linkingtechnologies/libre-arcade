# XPat2: recovery story

Part of the collection described in
[../SOFTWARE_ARCHAEOLOGY.md](../SOFTWARE_ARCHAEOLOGY.md).

XPat2 grew out of an X11 port of Spider into a table of 16 solitaire games for
Unix workstations. The last release is 1.07, from November 2000; Debian kept
patching it afterwards.

## What made it worth recovering

One engine plays all the games: each one is a row of rules (what may go on what,
when new cards are dealt) plus a few optional functions. A deal is a number, and
undo, replay and saved games all come from a single list of reversible moves.

## What the recovery found

- The licence of XPat2's own code is clear, but the archive also carries files
  of unclear rights. They are left out (see [PROVENANCE.md](PROVENANCE.md)).
- The program as released crashes when Save is pressed: a buffer of 24 values
  receives 32.
- Undoing a reshuffle did not give it back, and such a saved game could not be
  loaded again.
- A full foundation in Calculation accepted a fourteenth card, comparing it with
  a value read past the end of its table. Found while porting.
- A Spider hint bonus can never apply. It is kept as it is, because it changes
  only the advice and the port follows the original advice.

## The new interface

The X11 interfaces were not translated, and none of their images was taken. The
cards are two CC0 decks; on small screens the page draws a face with a large
index, and it turns the four rows of Blue Moon into columns.

## How the port was checked

The original engine runs without its X11 interface and plays random actions; the
JavaScript engine repeats them and must report the same state after each one.
See [specs/port-map.md](specs/port-map.md).
