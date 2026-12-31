# Provenance

## The original

- nPush by David Richmond, 2008, written in C++ for ncurses. Patches by Jamie McCloskey and David Baker. Levels by David
  Richmond, Artur "Zear" Rojek and Dopefish7590.
- Home page <https://npush.sourceforge.net/>, project <https://sourceforge.net/projects/npush/>.
- Version ported: **revision 37** of the Subversion repository, <https://svn.code.sf.net/p/npush/code/>, the head on
  2026-12-30, fetched file by file that day. Its last commit is of 19 February 2011. It is later than the last release, 0.7
  (July 2008): one more level, walking with the mouse, screens that fit 80x24.
- The release `npush-0.7.tgz` (99,142 bytes, SHA-256
  `f216d2b3279e8737784f77d4843c9e6f223fa131ce1ebddaf00ad802aba2bcd9`) was downloaded to compare the two and is not in this
  repository. It holds a compiled program, which was never run.

## `reference/npush-r37/`

The repository's files, unchanged, byte for byte, with their checksums in `SHA256SUMS`. The pictures `screenshot1.png` and
`screenshot2.png` are the project's own.

## Licence

**GPL-2.0-or-later**, read in the source itself: the headers of `npush.cpp` and `Makefile` say "either version 2 of the
License, or (at your option) any later version", and `readme.txt` says "GPL version 2 or above". The SourceForge project
page says GPLv2 only; the source is followed. `COPYING` is the GPL version 2.

The level files carry no notice of their own; they are part of the program distributed under that statement, and several
name their authors. Some show an author's e-mail address on screen, as upstream does. The origin of the title drawing and of
the icon is not stated; they are kept under the licence of the package.

The new code of the port is GPL-3.0-or-later.

## Choice of the game

No browser version, remake or successor of nPush was found on 2026-12-30 (repository, web and itch.io searches). The home page once
announced iPhone and Android versions; none was found. The last page change (2011) asks for a volunteer to write a
JavaScript version for a game site. Details in [`docs/m0-report.md`](docs/m0-report.md). The authors were not contacted.
