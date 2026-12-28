# The software archaeology behind Ant-Eater

This is the recovery story of this one game. The philosophy shared by every game in the collection is in [`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md).

## A development disk

In 2021, after an interview for the ANTIC podcast, Ed Fries sent Kay Savetz a disk image of his work, and Savetz published it with the source files exported for modern readers. The disk is a working one: the sources in MAC/65's tokenized form, the object files assembled from them, a backup of one module that differs in thirteen lines, fragments of older text in free sectors, and the assembler and debugger themselves.

The first question was whether the text files are the programs on the disk. They are, line for line, and an assembler written for the audit turns them into the object files made on that disk, byte for byte. The one large object file needed eight lines of addresses changed (the source was set to run from memory, the object was built for a cartridge) and three small changes of code. The three object files and one file of graphics fill an 8 KiB cartridge exactly, with a valid header, and it boots.

The export was not complete. The title's lettering and the recorded demonstration exist only in that graphics file, inside the disk image.

## A title screen that disagrees

The disk's build says `COPYRIGHT 1983 ROMOX INC` and lets you choose a level from 0 to 9. The screenshot published beside it says 1982 and has no level line. An interviewer had already told Fries, in 2015, that the released game had no level choice. The likeliest reading is that the disk holds a revision later than the one in the shops. Nothing here proves it.

## What the port found in the program

The game is its own screen: the board is the memory the display chip reads, so digging is writing a character, and finding out what lies ahead of the ant is reading one. Ant, anteaters and sugar are the chip's movable objects, and who has caught whom is asked of the hardware's collision registers, cleared once in every pass of the main loop.

Nothing waits for the screen. The speed of the game is the time the program takes, plus a delay loop that shortens as the levels rise. A port that runs one pass per frame would play a different game, so this one counts the time.

An anteater that wanders looks for a free square on four sides. If there is none, the original looks again, for ever. The port keeps that.

## How it was checked

The cartridge was run in a small Atari written for the purpose, the port beside it, and their memories compared at every pass of the main loop, with their pictures at one pass in 37. The first difference found was a temporary variable that the title's screen erase leaves behind. See [`specs/port-map.md`](specs/port-map.md), including what this does not show.

## The rights

Recorded in [`PROVENANCE.md`](PROVENANCE.md). The MIT notice carries the name of the person who published the disk, and the screen carries the publisher's. Neither gap was closed.
