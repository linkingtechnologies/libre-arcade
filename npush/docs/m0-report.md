# nPush: M0 report

Date: 2026-12-30. Scope: whether nPush can enter Libre Arcade. No porting code was written.

## Verdict

**Decided by the maintainer on 2026-12-30:** port r37 with the character look, and make a walk with the mouse or a finger
undoable. Done: see [`../README.md`](../README.md).

**GO.** A small, abandoned puzzle game with a clear licence, one source file and nineteen text levels. The original compiles
unmodified and can be driven by a program, so a port can be checked exactly against it. The decisions left to the maintainer
are at the end.

## What it is

Collect all the gold, then reach the exit. Rocks can be pushed, dynamite destroys a rock or another dynamite, and some levels
have two or three characters that are moved in turn. It is written in C++ with ncurses, on an 80x24 character screen.

## Source

By David Richmond, with patches by Jamie McCloskey and David Baker. Levels by David Richmond, Artur "Zear" Rojek and
Dopefish7590.

| Version | Where | Size | SHA-256 |
|---|---|---|---|
| 0.7 (July 2008) | [SourceForge release](https://sourceforge.net/projects/npush/files/npush/0.7/) `npush-0.7.tgz` | 99,142 | `f216d2b3279e8737784f77d4843c9e6f223fa131ce1ebddaf00ad802aba2bcd9` |
| r37 (February 2011) | [SVN repository](https://svn.code.sf.net/p/npush/code/), `npush.cpp` | 832 lines | `cbdfcdf7ed5c8a1645a244a9d841168db7390095334729dc70fe49fa460a0029` |

The release archive also holds a compiled program. It was not run and must not be committed.

**The port should follow r37.** It was never released as a version, but it is the authors' latest work:

- one more level (19, "Coffee Break");
- walking to a free cell by holding the mouse button, with the shortest path drawn;
- the screen moved up and left, and a two-column level menu, so that everything fits in 80x24;
- level 6 redrawn with a tip about the mouse, level 17 shortened (two dynamites fewer), level 18 narrowed (eight wall cells
  fewer). The maps of the other levels are the same.

The movement rules are the same in both.

## Licence

**GPL-2.0-or-later**, verified in the upstream source: the headers of `npush.cpp` and `Makefile` say "either version 2 of the
License, or (at your option) any later version", and `readme.txt` says "GPL version 2 or above". The SourceForge project page
says only GPLv2; the source wins. `COPYING` is the GPL version 2 text. The port can be GPL-3.0-or-later.

The level files carry no licence of their own. They are distributed as part of the program, under the statement above, and
several name their author. Some show an e-mail address on screen, as upstream does.

The only pictures are a 32x32 icon and a title screen drawn with characters (both show a figure pushing). Their origin is not
stated. There is no sound.

## Abandonment

- Last commit: [r37, 19 February 2011](https://sourceforge.net/p/npush/code/37/), a change to the project page.
- [SourceForge](https://sourceforge.net/projects/npush/): last update 2013.
- Packagers (FreeBSD, Homebrew, nixpkgs, Termux) still build 0.7. That is not upstream activity.
- No browser version, remake or successor found on GitHub (repositories and code) or by web search. An AmigaOS 4 build exists
  on Aminet.
- The home page once announced iPhone and Android versions. No release was found (App Store searched, Google Play only
  through web search).
- The [r37 project page](https://svn.code.sf.net/p/npush/code/index.html) says that a JavaScript version would be needed for
  a game site and asks for a volunteer. That site does not answer today and no such version was found.

## Behaviour a port must keep

- A rock moves only onto an empty cell, never onto gold or the exit.
- Dynamite pushed against a rock or another dynamite destroys it and is used up. Against empty space it just moves. Against
  anything else it does not move.
- The exit does not let the player in while gold is left.
- Other characters block the way, and so does any text inside a level.
- Undo is unlimited. Finishing a level starts the next one. There is no score, move count or saved progress.
- Colours: yellow walls and gold, green exit, blue player, red dynamite, plain rocks.

Two faults found by reading the source:

- A walk made with the mouse is not stored for undo: `u` then goes back further than the player expects.
- A click outside the level reads past the end of the map. A port cannot copy that and has to ignore the click.

## Verification

Level 1 of the hierarchy (executable oracle) is possible.

`npush.cpp` (r37) was compiled unmodified with g++ 12 against a small stand-in for ncurses, written for this report, which
keeps the screen as a grid of characters and reads keys from a script. With it:

- all nineteen levels loaded and were drawn;
- level 1 was completed with a list of moves, down to "Well done. Level completed.".

Not done: the other eighteen levels were not played, so their solvability is not checked. The stand-in does not show what real
ncurses draws (colours, line characters), and the mouse was not exercised.

## Port plan

- Logic in plain JavaScript, checked against the original with move lists over all nineteen levels.
- Level files copied byte for byte.
- The character screen drawn on a canvas, with the original title screen at start.
- Keyboard as in the original; mouse walk as in r37; for touch, tap to walk plus buttons for moving, pushing, undo and
  switching character.
- The usual menu, help, credits, English/Italian switch and cover.
- Branding uses only "nPush". No trademarked puzzle names.

The work is mainly in touch controls and in an 80x24 screen that stays readable on a phone held upright, which has to be tried.

## Decisions for the maintainer

1. Go ahead with the port?
2. Follow r37 (recommended) or the 0.7 release?
3. Keep the character look (recommended) or draw new tiles?
4. Make a mouse or touch walk undoable (recommended, and listed as a change) or keep the original fault?
