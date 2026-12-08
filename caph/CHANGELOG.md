# Changelog

## 1.0.0 (M2, 2026-12-08): the playable game

The page was finished the same day, before release:

- English and Italian (`public/src/i18n.mjs`, the help and the credits written in both); the browser's language picks
  the first, the IT/EN button changes it and the choice is remembered.
- Credits naming Roman Belov and linking to the original project and to Libre Arcade.
- A tidier bar: no debug button (the backtick key opens the view), the right-button switch became the editor's
  "Move", "Brush" became "Tilt", and the key letters are hidden on touch screens.
- `AGENTS.md`, `SHA256SUMS.txt` (`scripts/checksums.mjs`), and two screenshots of the page, in the editor and on a
  phone (`scripts/screenshots.mjs`).

- The game loop and input (`src/caph.c`) translated to `public/src/game.mjs`: strokes, keys, the right button, the
  editor's keys, frames of at least 16 ms, the 2-second waits after a win or a failure, the brush lag and the three
  overlays.
- The OpenGL drawing (`src/draw.c`) translated to `public/src/render.mjs`, following the rules of Mesa 22.3.6's
  llvmpipe: vertex arithmetic, clipping, line and triangle rasterization, texture interpolation, blending. A PNG
  decoder (`public/src/png.mjs`) gives the pixels libpng 1.2 gives the C.
- The original also runs in its default OpenGL build, headless on OSMesa (`tools/oracle/fetch-osmesa.sh`,
  `build-game-gl.sh`), with textures kept uncompressed. Against it, under four input scripts, the port has the same
  state on all 2,191 frames and identical pixels on all 53 screenshots (`evidence/game-gl/`, `test/game-gl.test.mjs`).
  The comparisons found the quad split, the blending rounding, Mesa's clipping of lines along the screen's edge, and
  the brush the original draws at the corner before the mouse moves.
- The page (`public/index.html`, `public/src/app.mjs`): canvas fitted at 4:3; mouse, touch and keyboard; buttons for
  every key and an editor "Move" switch for the right button; help; credits; a debug view (backtick key) with the random seed
  and `?seed=` to replay it.
- The collection's requirements: `dev`, `build`, `start` scripts, GoatCounter, "Play here", the catalog tile and the
  root README's lines, `STORY.md`.
- Reports: `docs/m2/M2-REPORT.md`, `RENDERER.md`, `C-TO-JS-MAPPING.md`.

## 0.1.0 (M1, 2026-12-07): original recovery and physics core parity

Not a playable release and not in the arcade's catalog.

- Recovered the Caph 1.1 release tarball from SourceForge and verified it against three independent records of its
  hash; identified the 1.1 commit (ea84a0a) in the author's git repository, which has no tags, by content; kept the
  tarball, its extraction and a bundle of the repository under `reference/`, unmodified. The Windows release, the
  AmigaOS port and the OS/2 fork are kept locally for comparison only.
- Licence audit, file by file (`docs/m1/LICENSE-AUDIT.md`, `docs/m1/LICENSE-INVENTORY.csv`): GPL version 3 or later,
  explicit in every source header; maps and images by inference.
- Built and ran the original in WSL against period libraries: a physics harness in four variants (release flags,
  strict IEEE, each with and without separate instrumentation), a second release build at `-O2`, and the full game,
  headless, driven by scripted input on a virtual clock.
- Translated `phys.c` and `maps.c` to JavaScript (`public/src/`), with glibc's and msvcrt's `rand()`. The engine equals
  the strict C build bit for bit on 41 scenarios (16 targeted cases and all 25 levels); against the release build it
  passes the acceptance table with two documented float-mode exceptions.
- Standalone map parser and writer: all 25 maps round-trip byte for byte, in both of the two layouts the release
  contains.
- Diagnostic page (`diagnostic/`): level select, start, pause, step, restart, point and link ids, tick counter, native
  trace overlay, trace export.
