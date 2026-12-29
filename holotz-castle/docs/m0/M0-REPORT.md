# Holotz's Castle: M0 report

Date: 2026-12-28. Scope: rights, existing ports, port size. No code ported,
nothing from the archive added to this repository, the original was not built
or run.

## Verdict

**GO.** One author for code, graphics, story and music, an explicit "or later"
licence on the code, and no browser port found. The cost is the size: this is
a medium to large port.

## Source examined

From https://deb.debian.org/debian/pool/main/h/holotz-castle/

| File | Bytes | SHA-256 |
|---|---|---|
| `holotz-castle_1.3.14.orig.tar.gz` | 3,691,364 | `42903559a9821b39eac6eba7730be0fcba12c9ad861ba2691f372c54371039b1` |
| `holotz-castle_1.3.14-13.debian.tar.xz` | 15,468 | `2900579f3d7294d3ca0cca0e4953032119d1ba4768b56d33d1318ef18fdfe01d` |

Author: Juan Carlos Seijo Pérez (MainReactor). The game's own copyright line
reads 2004-2009; the upstream tarball in Debian is dated 2009-05-15.

## Is it abandoned?

- No upstream version after 1.3.14 was found.
- Debian says the author's website has been unavailable since 2015; on
  2026-12-28 it answered with an empty page.
- Still packaged (Debian rebuilt it in 2026) and ported to other native
  platforms by third parties (FreeBSD, MorphOS with SDL2, Open Pandora). These
  keep it running and are not successors by the author.
- No browser, JavaScript or WebAssembly port found (GitHub search and web
  search).
- Not checked: the author's later activity. The Internet Archive copy of the
  site could not be fetched.

## Rights

| Material | What says so | Reading |
|---|---|---|
| Game sources `src/` | all 53 `.cpp`/`.h` files say "any later version" (GPL v2) | GPL-2.0-or-later |
| `JLib/` | LGPL "version 2 ... or any later version" in the headers (109 of 110 files mention the Library GPL; `Util/JRW.cpp` has no notice) | LGPL-2.0-or-later |
| Graphics, animation, story, music | in-game credits name Juan Carlos Seijo Pérez for each; `res/main/readme` carries his copyright; Debian: `Files: *` GPL-2+ | GPL-2.0-or-later on the project statement; no per-file notice |
| Sound effects (WAV) | no separate credit | project statement only |
| Add-on levels `res/stories/milanb` (12) | acknowledgements: Milan Babuškov | contributed to the project; no own notice |
| Translations | a dozen translators named in the acknowledgements | contributed to the project; no own notice |
| `res/font/font.ttf` | name table: "Holotz Sans", copyright Bitstream 2003, Bitstream Vera permission text | Bitstream Vera licence, keep it with the file |

`LICENSE.txt` is GPL v2. A port can be GPL-2.0-or-later, so it sits under the
collection's GPL v3 without a conflict; the font keeps its own licence.

Design: MobyGames describes it as a Lode Runner style game. The name is the
author's own. Not checked: trademark registers, and whether any texture comes
from outside (a sample of theme tiles showed nothing recognisable).

## What is in it

- Platform game with a story: the player controls two characters in turn,
  collects objects to open the exit against a timer, with ladders, bars, ropes,
  breakable floors and several enemy types.
- 45 levels: 33 in the main story, 12 add-on. Scripted dialogue scenes, 11
  script files per language, 13 languages.
- Two themes (`default`, `dungeons`), 4.3 MB; 11 WAV files, music included.
- C++ on SDL, drawn through OpenGL.
- `src/` 18,171 lines, of which the level editor `HCed.cpp` is 3,385.
  `JLib/` 21,253 lines.

## Port size: medium to large

- The game logic to transcribe is roughly 14,000 lines without the editor.
  Much of `JLib` is replaced by browser APIs, but its sprite, image and file
  formats have to be read.
- Levels (`.hlv`) and sprites (`.spr`) are binary. They need parsers, or a
  converter in the repository with the originals kept.
- Images are TGA, sounds are 4-bit (ADPCM) WAV: both need converting.
- The script language (`.hcs`: dialogue, movement, sound) needs its
  interpreter.
- Timing is in milliseconds, not fixed frames; a lockstep comparison needs a
  virtual clock.
- The original is keyboard and joystick; touch controls would be new.
- Leave the level editor out of a first version.

## Verification

Level 1 of the hierarchy (executable oracle) looks possible and is **not yet
demonstrated**: build the C++ original in WSL with a virtual clock and a
software OpenGL, as was done for other games here (Ri-li, Caph). Debian's
binary package can serve for a first visual comparison.

## Suggested next steps (M1)

1. Build and run the original in WSL.
2. Parsers for `.hlv` and `.spr`, checked against all 45 levels.
3. One level playable: movement, objects, exit, one enemy type.

## Decisions for the owner

- **D1.** Ship the add-on levels and all translations, or only the main story.
  Recommended: all, with the credits.
- **D2.** Port without the level editor. Recommended: yes.
