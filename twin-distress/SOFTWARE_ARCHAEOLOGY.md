# Software archaeology: Twin Distress

The collection's approach is described in [../SOFTWARE_ARCHAEOLOGY.md](../SOFTWARE_ARCHAEOLOGY.md).

## The find

Twin Distress is one C file of about 4,000 lines on SDL 1.2, released on SourceForge in 2003 and 2004. The 1.1.0 archive is still
there, and the same bytes were printed on the Linux Format 58 cover DVD.

## What was recovered

The rules, the screens and all the pictures. The music and sounds stay behind, because a permission given to one author and a
"Freeware" label are not licences that travel with a port.

## Reading the original by running it

The game was compiled again with stand-ins for SDL: a clock that the test controls, a list of commands in place of the mouse, and,
for the pictures, a plain block of memory in place of the screen. The original loop then plays and draws by itself, and the port is
checked against it move by move and pixel by pixel.

## What the comparison showed

- Easy allows three turns only if chosen in the menu. Restored from the options file it allows two.
- The read me says half the Insane blocks are L and half R. The code draws each one at random.
- Very Hard shuffles every 15 to 20 seconds, while a comment in the code says 20 to 25.
- A wrong move made while a path is still on screen can lead the program to read outside the board.
- The shuffle clock does not stop during a pause.
