# Provenance

## The original

- "Space Logic Adventure" by Jakub Młokosiewicz (`hckr`). C++17 with SFML 2.
- Home: <https://github.com/hckr/space-logic-adventure>, with releases 1.0 to 1.2 (the last on 2017-09-13).
- Download: the source archive of commit `7465c7ffb70b0488ce4ff88620e3d35742f4fb06` (2020-07-06) from GitHub, 11,234,762
  bytes, SHA-256 `e4e11b8b2cf044728acac618b643648865213f0fe8c6bffa9bc5eb6086bf4417`, fetched on 2026-12-31. Its 74 files
  match the Git blobs of that commit.
- Kept unpacked and untouched in `reference/space-logic-adventure/`, with checksums in `reference/SHA256SUMS`. Most of its
  12 MB are the author's sources of the sounds (`sfx/*.wav`).

## Licences

| Material | Licence | Evidence |
|---|---|---|
| Code, concept and level design, © 2017 Jakub Młokosiewicz | MIT | `LICENSE` |
| Graphics: Kenney's *Space Kit*, made by the author into `background.png` and `tileset.png` | CC0 | `dist/assets/Graphics-License.txt`, `gfx/License.txt` |
| Music and sound effects by LittleRobotSoundFactory and landlucky (freesound.org), modified by the author | CC BY 3.0 | `dist/assets/sounds/License.txt`, `sfx/License.txt` |
| Font VT323, © 2011 The VT323 Project Authors | SIL OFL 1.1 | `dist/assets/VT323-Regular-License.txt`, the font's name table |

The licence files of the sounds name the two freesound.org users and the licence, not the single sounds each one made.

## Abandonment

On 2026-12-31: last release 2017-09-13, last change to the code 2019-06-26, last commit 2020-07-06. A branch for Android
was started and did not work. One fork, without changes. The author is active on GitHub with other things; no remake of
this game and no browser version was found (GitHub, web search, itch.io search). The project's page offers downloads
only.

## What is distributed

- `public/data/levels/`: the seven levels and their list, byte for byte.
- `public/assets/background.png`, `tileset.png`: byte for byte.
- `public/sounds/*.ogg`: byte for byte.
- `public/assets/glyphs.png`, `public/data/glyphs.json`: the characters of VT323 as SFML 2.5 draws them, at the sizes and
  outlines the game uses, made by `tools/oracle/glyphs.cpp`. The font file itself is not distributed.
- `public/licenses/`: the licence files of the material above.
- `public/src/level.js`, `game.js`, `sound.js`, `tiles.js`, `words.js`: translated by hand from the C++ (`tiles.js` with
  the table of `tileset.hpp`), under the original's MIT licence.
- The rest of `public/` is new: the page, the drawing, the sound output, the Italian texts and the icon
  (GPL-3.0-or-later).

Not carried over: the window itself, the build files and the Windows cross-compilation script, the sources of the
pictures and sounds (`gfx/`, `sfx/`), the tool that made `tileset.hpp`.
