# The software archaeology behind Sea Chase

This is the recovery story of this one game. The philosophy shared by every game in the collection (preserve
the reasoning and not just the artifact, verify by execution rather than resemblance, record provenance
instead of erasing it) is in [`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md).

## A disk that carries its own history

In 2021 Kay Savetz published what Ed Fries had sent: a disk image with the assembler sources of Sea Chase,
dated 14 April 1983 in their header. The text exports beside it could not build the game, because the
graphics sources existed only on the disk. Taken from there, the sources rebuild the objects saved with
them byte for byte, and what they give is what Romox put in the cartridge: all 5,812 bytes the disk defines
are identical in a dump of it.

A prototype dated 1982 also survives, as a dump. It is the same game before it became a product: no time
limit, no extra submarine, no high score, no tune. Its unused memory still holds lines of the source, two of
which were found nowhere else. ([Comparison](docs/m0/PROTOTYPE-COMPARISON.md).)

## Collisions are pictures

The program has no hit boxes. It draws, and then asks the video chip which coloured pixels met. A port that
computed rectangles would be another game, so the port draws the same picture and derives the collisions
from it, and the comparison with the original includes every pixel.

## An oracle that was wrong twice

To run the original here, a small Atari was written first, and the port was then held to it frame by frame.
Comparing pictures found faults on both sides. In the port: a reserve submarine short on the board, and
screens cleared a frame too early. In the Atari: the ship and drones were drawn in front of the waves, when
the game's priority register puts them behind, and one band of sky started a line late, because the Atari
ran a few instructions after the next line's interrupt that the hardware, going by its documented timing, runs before it. A test instrument
written for the occasion deserves the same suspicion as the thing it tests.
