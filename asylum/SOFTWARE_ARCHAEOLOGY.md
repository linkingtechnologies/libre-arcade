# The software archaeology behind Asylum

This is the recovery story of this one game. The philosophy shared by every game in the collection (preserve the
reasoning and not just the artifact, verify by execution rather than resemblance, record provenance instead of erasing
it) is in [`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md).

## A 1994 game and a 2002 archive

Andy Southgate wrote *Asylum* for the Acorn Archimedes in BBC BASIC V with inline ARM assembler. The shipped game
files carry stamps of January 1995; the engine source, `D2`, is stamped July 1995. In December 2002 he assembled an archive
of his sources and put its content in the public domain, with a covering note that says so in its last line. The note's own
RISC OS stamp reads December 1998, four years before the date in its text: an inconsistency the audit records and does
not settle. The archive is still served by a fan site, and the file served today is byte-identical to the
one in this repository.

Two things in the archive are not what they look like. The `GameCode` file in the source tree is not ARM code (a
fraction of its words look like instructions, and it holds text from an unrelated scroll-text demo): it was damaged or
substituted when the archive was assembled. The working program survives in the compressed game files of the same
archive, and in the Acorn 2.01 release. And the only C source in the archive is a small desktop launcher, not a C
version of the game.

## What M0 found, and what M1 had to settle

The first audit separated what the public-domain statement covers (everything inside the archive) from what it does
not. Outside it are the 2002 and later Acorn distributions (launcher glue, and five levels made in 2006 by an unknown
author) and everything the SDL port added. The port by Hugh Robinson (2006 to 2009, GPL) was identified as a useful
reference and not as the source, because it is a different program: an author's C reading of the same game.

The question that mattered most was which engine to follow. The engine source is newer than the game files that shipped.
M1 wrote a BBC BASIC V and ARM2 assembler for the purpose and assembled D2: with three edits made after the release
undone, it produces the shipped game code byte for byte, apart from bytes the source cannot determine (alignment
padding, a few last-place digits of BASIC's 5-byte floats, one address). So the port could be a transcription of the
program that players actually ran. The owner decided to follow that one, to keep its literal quirks (for example a
spinner sound whose volume comes from `MOVMI R0,R0` where an absolute value was clearly meant), and to take the starting
values of its random generators from the host, since on an Acorn they came from leftover memory.

## Running a program from 1995 without its machine

There is no RISC OS ROM here and none was used. M2b built an ARM2 interpreter that runs the shipped game code
instruction by instruction, with the operating system and the platform modules re-created call by call. The sprite
plotter and one of the modules run as their own machine code; the two sound modules are recorders that log each call
with its registers. That interpreter is the oracle for everything after it.

## What the port is checked against

- **Data and rendering (M2).** Every compressed file against the original's own decompression code, and 2,788 frame
  comparisons against the shipped game code.
- **The player (M3) and the world (M4).** Routine by routine, on the same state: 53,959 comparisons for the player and
  46,262 for the world, 0 differing, with nearly every instruction of those routines executed by the original while
  comparing. Whole-frame fixtures compare every frame's object tables, bullets and random seeds.
- **The game flow (M5).** The prelude, the menus, the zones, the neurons and the high scores, replayed against the
  original from the same key presses in 13 scenarios; the picture and state are equal on every display flip, and the
  files the game writes are byte-equal.
- **The sound (M6).** Only the calls the game makes to its sound modules are compared (4,292 calls in the 13 scenarios,
  0 differing). The sound itself is a reconstruction from the voice and tune files and the numbers of the SDL port, made
  in Web Audio: the modules have no source, and nothing of theirs can be run here. It can only be judged by ear.

## What stays unresolved

The origin of the Acorn 2.02 archive supplied for the audit (it differs from the file the fan site serves), the unknown
author of the 2006 levels, the exact sound of the original modules, and the meaning of the fine-tune word in the voice
files. Each is written in the audit documents, none is settled by assumption.
