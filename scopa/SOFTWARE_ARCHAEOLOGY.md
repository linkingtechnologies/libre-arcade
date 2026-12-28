# Software archaeology: Scopa

The method behind this collection is in
[`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md). This is what it
found here.

## The find

`scopa_z6.zip` on the IF Archive holds a story file, a Blorb of card pictures and
the Inform 6 source. It is a graphical game for version 6 of the Z-machine, a
format made for text adventures with pictures, used here for a card table with
buttons and a mouse. Recompiling the source with Inform 6.31 gives back the
published story file except for five bytes of the serial number.

On today's Frotz (2.54) the unchanged file stops with an illegal opcode. The
audit played a patched copy, used only for testing.

## Proof

The original routines were cut out of `scopa.inf`, compiled with a small driver
and run in `dfrotz` next to the port, on the same shuffles. Over 10,000 rounds
every legal move, every score of the computer's judgement, every chosen move and
every pile agreed: 15,372,736 values. Changing one weight from 6 to 5 makes the
comparison fail, so it does look at what it claims to look at.

## What the computer really does

Before the last deal it scores each move by a list of terms, without looking
ahead and without looking at your cards. In the last deal the deck is empty, the
remaining cards can be worked out, and it searches to the end.

Running the original showed things the source does not announce:

- The count meant to track odd and even values is reset and never carried on,
  so that term judges only the shape of a capture.
- When it leaves a table that a single card could sweep, and no unseen card has
  that value, it still takes off the full penalty, as if the scopa were certain.
- Among equal moves it takes the first in the early deals and the last in the
  endgame.

All three are kept. A port that corrected them would be a different opponent.

## The pictures

The Milanese deck is not in a picture file: it is compressed into the program,
row by row, and `tools/cards/extract.mjs` decodes it as the original's drawing
routine does. The other two decks were in the Blorb at 52 by 84 pixels, adapted
by the author from photos on Wikimedia Commons; the port cuts them again from
those photos.
