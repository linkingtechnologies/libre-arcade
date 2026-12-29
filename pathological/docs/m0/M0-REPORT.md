# Pathological: M0 report

Date: 2026-12-28. Scope: rights and port size. No code ported, nothing from the
archive added to this repository, the original was not run.

## Verdict

**GO, conditional** on decisions D1 to D3 below. The code is small and clearly
licensed. Graphics, levels, music and sounds rest on project-wide statements,
with no per-file notice.

## Source examined

- `pathological-1.1.3.tar.gz`, 6,995,274 bytes
- https://downloads.sourceforge.net/project/pathological/pathological/1.1.3/pathological-1.1.3.tar.gz
- SHA-256 `813ef0812ba6b3218b35c2ddea423c9c6ee912925824497f52d5310bc76f85de`
- Author: John-Paul Gignac, 2003

## Is it abandoned?

- The desktop game stopped at 1.1.3, released 2003-07-17. The 2013-04-01 date
  on the SourceForge page is not a release.
- The author published an Android remake: released 2016-05-12, last updated
  2019-08-01, version 1.9, with ads
  (https://play.google.com/store/apps/details?id=org.gignac.jp.pathological,
  read on 2026-12-28). Its source and licence were not determined.

So this would be a port of the 2003 desktop original. Do not describe the game
itself as abandoned.

## Rights

| Material | What says so | Reading |
|---|---|---|
| `pathological.py`, `write-highscores.c`, man page | header: GPL "either version 2 ... or any later version" | GPL-2.0-or-later |
| Distribution as a whole | `README`: GPL "version 2" (no "or later"); `LICENSE`: GPL v2 text; SourceForge: GPLv2 | conflicts with the headers for anything without one |
| Graphics (PNG, JPG, GIF, XCF) | no notice; `README` credits: logo by Carrie Bloomfield, in-game graphics "partially based on artwork by Mike Brenneman" | treat as GPL-2.0-only |
| Levels (`circuits/all-boards`) | `author=` lines: J-P Gignac, Mike Brenneman, Kim Gignac | treat as GPL-2.0-only |
| Music (`intro.xm`, `background.xm`) | `README`: "Soundtrack by Matthias Le Bidan"; no licence inside the modules (instrument names say "Matths") | GPL-2.0 by inclusion; origin of the samples unknown |
| Sound effects (18 WAV) | `README`: "A few" come from CannonSmash and Gnibbles, both GPL; which ones is not said | GPL by the README; per-file origin unknown |

Debian ships the package and lists everything under one GPL-2+ stanza.
Libregamewiki says GPLv2+ for code and media. Neither is a statement by the
author, so the table keeps the narrower reading for files without a header.

Name and design: "Pathological" is the author's own name for it. The man page
calls it "an enriched clone of the game 'Logical' by Rainbow Arts", which must
be said in `PROVENANCE.md`. Not checked: whether any level or picture copies
*Logical*, and whether the name is a registered trademark.

## Files

- `pathological.py`: 2,199 lines, one file, Python 2 with pygame.
- `circuits/all-boards`: 722 lines, 50 levels (300 board rows, 6 per level).
  49 carry an `author=` line.
- `graphics/`: 3.3 MB including XCF sources; screen 800x600, tiles 92 px.
- `sounds/`: 200 KB. `music/`: 11.7 MB (FastTracker XM, 14 and 10 channels).
- No font files: the game uses pygame's default font.

## Port size: small to medium

Easy:

- Fixed 100 frames per second, integer positions, an 8x6 grid, about a dozen
  tile classes with one method for marbles each.
- The level format is documented at the top of the levels file and can be
  loaded unchanged.
- Mouse only in play: left click ejects, right click rotates.

Needs care:

- Music. Either render the XM files to a compressed format (the XM stays in
  the repository as the source) or write or vendor an XM player.
- Sprites use a colour key taken from the top left pixel (some set it
  explicitly); it has to become transparency, offline or at load time.
- Text will not match pixel for pixel without pygame's font.
- `random` drives launched marbles and triggers, and `md5` picks the levels
  after the last one. A comparison with the original needs the random choices
  injected on both sides.
- Touch screens need a gesture for the two mouse buttons.
- High scores move from a shared file to `localStorage`.

Original defect found by reading: F4 on the intro screen calls
`toggle_sound(1, self.dirty_rects)`, but `toggle_sound` takes no argument, so
the game would stop with a `TypeError`. Reproduce or fix, and record it.

## Verification

Level 1 of the hierarchy (executable oracle) looks reachable and is **not yet
demonstrated**: the logic can be driven frame by frame with a stand-in for
pygame. Python 2 is not installed on this machine; the choice is to install it
(for example in WSL) or to convert a copy of the script to Python 3 with
mechanical changes only (integer division must be kept).

## Decisions for the owner

- **D1.** Accept a declared clone of *Logical*, of a game whose author still
  offers an ad-supported Android version.
- **D2.** Music and sounds: keep the originals on the project-wide GPL
  statements (recommended, with the doubts written in
  `THIRD_PARTY_NOTICES.md`), or replace them.
- **D3.** Licensing of the folder: port code GPL-2.0-or-later, original assets
  and levels kept as GPL-2.0 files (recommended). The game is then not "all
  GPL v3".

## Not done

- The original was not run.
- The origin of each sound effect was not traced against CannonSmash and
  Gnibbles.
- Only `graphics/intro.png` and `backdrop.jpg` were looked at.
- Later changes in Debian's package (for instance a Python 3 patch) were not
  examined.
