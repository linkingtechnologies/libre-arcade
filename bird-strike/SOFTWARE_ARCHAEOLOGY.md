# The software archaeology behind Bird Strike

This is Bird Strike's own recovery story. For the philosophy shared by every game in this collection, see
[`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md). The measurements behind the statements below are in
[`docs/m0/M0-REPORT.md`](docs/m0/M0-REPORT.md).

## A disk kept for 37 years

Andrew Frigaard wrote Bird Strike for the BBC Micro, and Firebird published it in 1984. In 2021 the author released the sources
under the GPL v3, from a backup on a 5.25 inch disk. Their README says what the files are like: a mix of BBC BASIC with inline
assembler and binary files, few comments, labels of two or three characters. Memory was so short that source and assembled code
had to fit in RAM together, and the older routines were patched where they stood.

The release has three folders. `Original/` is the 1984 disk. `Build/` is a commented transcription for a modern assembler.
`Clean/` is a new, reworked version by the author.

## Which version to port

The README says that `Build/` produces the published tape version without protection and loader. That could be tested, because the
game as it was sold survives as a disk binary, published by Iain McLaren, whose disassembly and bug report led the author to
recover the sources.

- The program rebuilt from `Original/`, following the steps of `!BOOT` and the BASIC file, matches the released game code in
  2,832 of 2,834 bytes. The two others are call targets moved by four added instructions.
- `Build/` at the last commit does not assemble, and with its missing constants supplied it wipes game data at every level.
- `Build/` at commit `6fd80ee` shares 7,056 of 7,168 bytes with the release. It moves the pigeon counter, which changes what the
  game does.
- `Clean/` crashes in level 9.

So the baseline is the released binary. The sources at `6fd80ee` give its readable form, and `tools/m1/release.mjs` adds the
differences. A test checks the SHA-256 of the result against the released bytes, which are not copied here.

## Running the original beside the port

`tools/m0/asm.mjs` assembles the sources and `tools/m0/machine.mjs` runs them on a small 6502 with the operating system calls
replaced. `tools/m1/lockstep.mjs` gives the same keys to that machine and to the port, and after every frame compares variables,
lists, sprites, all of screen memory and every `SOUND` block.

The comparison found two mistakes in the port:

- the test that sends a waiting plane into a dive again after the player dies was inverted;
- the released game clears a pigeon counter at one address and counts at another, so the count carries over to the next game. The
  port had cleared the right one. It now does what the release does.

Coverage was measured on the original: the instructions that no scripted run executes are dead code and a few that need states
the runs cannot reach. `test/oracle.test.mjs` lists them.

## The level 22 crash

The game adds a bomb slot at every level and has room for 11. From level 12 the bomb routine writes into the data that follows:
the clouds, then the pigeon animation, then the sprite pointers. In level 22 it crashes. McLaren reported this, and the released
binary run here does the same. The port stops the slots at 11. It is the only change to the game, and a test shows both
behaviours.

## What is reconstructed

The oracle replaces the operating system, so it says nothing about what the operating system did: drawing the lines of the
scenery, the letters, the teletext title page and the sound. These are written from documented behaviour and were not compared
with a BBC Micro or an emulator. The mosaic lettering of the title is the game's own data. The shape of every other letter is
ours.

## Still unknown

- Whether the tape release differs from the disk binary. Only the disk binary was compared.
- The tune of eight notes that opens a new game. It is played from the game's data and has not been identified.
- How the tunes sounded on the machine, as far as this port can tell.
- The tape loader, its music and the printed instructions. None of them is in the release.
