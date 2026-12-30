# Marryampic II: recovering it

The collection's approach is in [the root document](../SOFTWARE_ARCHAEOLOGY.md).

## What survived

The author's page still offers the source of 0.8 and a handful of card sets. The engine is free software; the cards, which
the game cannot start without, are not something this collection can publish. So the engine was ported and the card sets
were drawn anew in the format that the author documented in `docs/MakingCardsets.txt`. The same files work in the original
program, which is how the comparison runs on them.

## The oracle

`marryampic2.cpp` and `SFont.c` compile unchanged on a current Linux. `tools/oracle/harness.cc` gives them a virtual clock
and a scripted event queue, draws with the real SDL 1.2 on its dummy video driver, reads pictures that were decoded
beforehand (in place of SDL_image) and reports which sound file was played (in place of the sound output). The port is
driven by the same script in Node.

## What the comparison found

- SDL 1.2 blends with `(((s - d) * a + 255) >> 8) + d`, which is not an exact copy even when a pixel is opaque.
- `SFont_InternalInput` reads an event that nothing has set. The oracle is built with
  `-ftrivial-auto-var-init=zero`, so that it does the same thing on every build.
- Each wheel notch is taken only every other time, because the original expects two events per notch.
- `AddFound` and `AddPlayed` test `NumPlayer < NBR_PLAYERS - 1`, so the fourth player's score stays at zero. Fixed.
