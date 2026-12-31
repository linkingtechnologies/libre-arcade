# Software archaeology: Space Logic Adventure

The collection's principles are in [`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md). This is what recovering
this game took.

## The find

Jakub Młokosiewicz wrote the game in 2017 for Gynvael's Summer GameDev Challenge, and its README says it won the first
place. It was distributed as programs to download; an attempt to bring it to Android stopped at a black screen.

## Running it again

The sources compile unchanged with SFML 2.5 on Linux. To compare a port with it, the game must be made repeatable: a
small library loaded into it takes over its clock (1/60 of a second at every picture), its keyboard (a script) and its
sound card (every call is written down), and copies out every picture from the screen, which here is a virtual one
(`tools/oracle/`). The original's own code is not touched.

## Drawing the same pixels

The game moves nothing by itself, but almost nothing in it sits on a whole pixel: the tiles are placed by an isometric
projection that divides by 1.43, and texts are centred by their width. The pictures the original puts on screen are
therefore smoothed ones, and how they are smoothed is decided by the graphics library it runs on, here Mesa's software
renderer. The port follows its arithmetic: 8 bit weights for the smoothing, single precision for the colouring of the
tiles, rounded 8 bit products for transparency.

The letters were the other half. A browser would draw VT323 its own way, so the glyphs were taken from SFML, outlines
included, and are laid out with the rules of `sf::Text`.

One detail shows how literal this has to be: some pixels of the background picture are not quite opaque, and the original
never clears its window. Each new picture therefore keeps a trace, one part in 255, of the one before. The port keeps it
too.

## What the original gets wrong, and what the port does about it

On level 5, TELEPORT, one tile is open towards a place where there is no tile. Walking that way, the original asks its map
for a tile that is not there and closes with an error (`std::out_of_range`). This was reproduced with the original
program. The port refuses the step.

Nothing else was corrected. The quirks of play stay: a level code skips to its level, a key held down does not repeat,
and a tile that still has a second to live can be crossed again.

## What was not recovered

The single sounds are credited to two freesound.org users without saying which is whose. The port was not listened to
against the original, and no real phone has run it.
