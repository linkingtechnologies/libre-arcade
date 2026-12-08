# Caph

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/caph/public/index.html)**

A port of **Caph 1.1**, the physics sandbox game that Roman Belov released in October 2010 (C, SDL 1.2, OpenGL). You
draw with the mouse or a finger, and every stroke becomes a solid, a rope or a bendable object that falls, swings,
tears and collides. In each of the 25 levels the red object has to touch the green one.

The physics engine, the map loader, the game loop and the OpenGL drawing are translated from the C and checked against
the compiled original:

- **Physics.** Bit for bit, against the C built with strict IEEE single precision (M1, 41 scenarios).
- **Game.** Frame by frame, under scripted mouse and keyboard input (M2, 2,191 frames).
- **Pictures.** Pixel by pixel, against the original's OpenGL build drawn by Mesa's llvmpipe (M2, 53 screenshots, no
  difference).

Reports: [`docs/m1/M1-REPORT.md`](docs/m1/M1-REPORT.md) and [`docs/m2/M2-REPORT.md`](docs/m2/M2-REPORT.md).

## Playing

Draw with the left button or a finger. **A**, **S** and **B** choose a solid, a rope or a bendable wire; the right
button cycles them too. **D** deletes the last object, **T** stops time, **R** reloads the level, **N** and **M** move
to the next and the previous one, **U** makes the pencil tilt as it follows the pointer, and **P** is the level editor.

On a touch screen every key has a button (the key letters on them show only with a mouse). In the editor, the **Move**
switch turns presses into right-button presses, to pick objects up. **Help** lists every key, and **Credits** names
the original author and links back to Libre Arcade. The page speaks English and Italian (the **IT**/**EN** button;
the browser's language picks the first one). The backtick key opens a debug view with the random seed, which
`?seed=` replays; it has no button, as players do not need it.

The original has no sound. Saving a level from the editor (K) and quitting (Q) belong to the desktop game and do
nothing here.

## What is here

| Path | What it is |
|---|---|
| `public/index.html`, `public/src/app.mjs` | the page: canvas, input, buttons, help, credits, debug view |
| `public/src/i18n.mjs` | the page's words in English and Italian |
| `public/src/game.mjs` | the game loop and input, translated from `src/caph.c` |
| `public/src/render.mjs` | the drawing, translated from `src/draw.c`'s OpenGL path as Mesa's llvmpipe draws it |
| `public/src/png.mjs` | a PNG decoder that gives the C's libpng 1.2 pixels |
| `public/src/phys.mjs` | the physics engine, translated from `src/phys.c` |
| `public/src/maps.mjs` | the map parser, loader and writer, from `src/maps.c` |
| `public/src/rand.mjs` | glibc's and msvcrt's `rand()`, for flying objects |
| `public/maps/`, `public/img/` | the 25 levels with `maps.list`, and the paper, brush and icon: unchanged copies of the release's |
| `diagnostic/` | a page that runs the engine on any level, step by step, with ids, links and a native trace overlay |
| `reference/` | the original release, its extraction and the author's git repository ([`reference/README.md`](reference/README.md)) |
| `tools/oracle/` | the builds of the original (physics harness; game shim, software and OpenGL), patches kept apart, game scripts |
| `tools/`, `scenarios/`, `test/` | trace writers, replay and picture comparisons, the 41 physics scenarios and the tests |
| `docs/m1/`, `docs/m2/` | the reports; [`docs/m2/RENDERER.md`](docs/m2/RENDERER.md) explains how the pictures were matched |
| `evidence/` | parity results, the float flag study, the original game's traces, screenshot hashes and contact sheets |
| `screenshots/` | `01`, `02`: frames drawn by the port's renderer; `03-editor`, `04-mobile`: the page in headless Chrome (`npm run screenshots`) |
| `AGENTS.md` | the rules for working on this folder: licences, oracle, quirks to keep, owner decisions |
| `SHA256SUMS.txt` | the SHA-256 of every committed file of the folder (`npm run checksums`) |

## Commands

```sh
npm install
npm run dev            # http://localhost:8094/
npm run build          # copies public/ to game/
npm start              # build, then serve game/ on port 8094
npm test               # physics, game and picture parity (against committed evidence), page, maps, rand, hashes
npm run lint
npm run check          # lint and tests
npm run diagnostic     # then open http://localhost:8093/diagnostic/index.html
npm run screenshots    # screenshots/03-editor.png and 04-mobile.png, with headless Chrome
npm run checksums      # rewrite SHA256SUMS.txt (node scripts/checksums.mjs --check only compares)
```

Rebuilding and running the original needs WSL or Linux with gcc. See
[`docs/m1/ORIGINAL-BUILD-REPORT.md`](docs/m1/ORIGINAL-BUILD-REPORT.md) and the reproduction sections of the two
reports.

## Licence

The original is © 2009 Roman Belov (the year in its source headers), under the GNU GPL version 3 or (at your option) any later version, as every
source file of the release says. The translation and all new files here are `GPL-3.0-or-later`. `LICENSE` is the
release's own `COPYING`. See [`PROVENANCE.md`](PROVENANCE.md), [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)
and [`docs/m1/LICENSE-AUDIT.md`](docs/m1/LICENSE-AUDIT.md).
