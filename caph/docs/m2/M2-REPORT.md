# Caph 1.1: M2 report (2026-12-08)

M2 turns the M1 engine into the playable game: `caph.c`'s loop and input, `draw.c`'s drawing, the page, and the
collection's requirements. The verdict is **GO**. The game is playable at `public/index.html`, in the catalog, and
equal to the original on everything the oracle can show.

## Verdict in numbers

| Check | Result |
|---|---|
| Physics against the strict-IEEE C (M1, unchanged) | 41 of 41 scenarios identical bit for bit |
| Game state, frame by frame, under scripted input | 2,191 of 2,191 frames identical (4 scripts) |
| Pictures, pixel by pixel, against the original's OpenGL build | 53 of 53 screenshots identical, no tolerance |
| `npm run check` | lint clean; all tests pass |

## The oracle

The M1 game shim ran the original through its software renderer. That is a build option, not the release's look: it
swaps red and blue on the paper, draws no overlays and does not tint the brush. For M2 the original also runs in its
default OpenGL build:

- **OpenGL.** Mesa 22.3.6's OSMesa and llvmpipe, from Debian 12 packages fetched without root and checked against
  their SHA-256 (`tools/oracle/fetch-osmesa.sh`).
- **The builds** (`tools/oracle/build-game-gl.sh`). `game-gl` uses strict IEEE floats, the reference arithmetic the
  owner chose. `game-gl-release` uses the release's `-ffast-math`, built for comparison only.
- **The run.** `tools/oracle/run-game.sh` with `CAPH_GL=1` drives a script of mouse and key events on a virtual 16 ms
  clock. It writes one trace line per frame and a BMP for each `shot`.

`game-shim.c` wraps `glTexImage2D` so that textures stay uncompressed. Both choices are conformant; llvmpipe's own
compresses them lossily ([`RENDERER.md`](RENDERER.md)).

## What was built

| File | What it is |
|---|---|
| `public/src/game.mjs` | `caph.c` without SDL: events, stroke sampling, frames, win and failure waits, level progression, brush lag, overlays |
| `public/src/render.mjs` | `draw.c`'s OpenGL drawing, following llvmpipe's rules: vertex arithmetic, clipping, line and triangle rasterization, interpolation, sampling, blending |
| `public/src/png.mjs` | the two PNGs decoded as libpng 1.2 decodes them for the C |
| `public/src/app.mjs`, `public/index.html` | the page: canvas fitted at 4:3; mouse, touch and keyboard; buttons for every key; a "Move" switch in the editor for touch; help; credits linking to the original and to Libre Arcade; a debug view (backtick key) with the random seed |
| `public/img/` | the release's `paper.png`, `brush.png`, `icon.png`, byte for byte |
| `tools/game-core.mjs`, `game-replay.mjs`, `picture-compare.mjs` | the script runner, the trace comparison, the pixel comparison |
| `tools/oracle/game-scripts/edges.txt` | a fourth script, written for M2's blind spots |
| `evidence/game-gl/` | the original's traces, stdout, stderr, screenshot hashes and contact sheets for the four scripts |
| `test/game-gl.test.mjs`, `test/page.test.mjs` | the parity tests, and the page's structure, keys, assets and analytics |

## What the comparisons found

These differences turned up in the port, and each was traced to the original and fixed:

1. **Texture compression.** llvmpipe stores the paper as DXT1 by default. The oracle now keeps the files' pixels
   instead (see above).
2. **The quad split.** llvmpipe draws a quad as (0, 1, 2) and (0, 2, 3). With the other diagonal, the texel rows where
   the coordinate falls exactly on a boundary differed in two wedges of the screen.
3. **Blending.** Blending is two rounded 8-bit products and a saturated sum, not one rounded lerp. This was fitted on
   58,704 blended pixels.
4. **Clipping.** Map lines along the screen's left edge are clipped by Mesa's `draw` module, whose new end points are
   computed in C. Without that, levels 15, 18 and 20 differed by a column.
5. **The brush before the first mouse motion.** The C draws it from uninitialised locals, which hold zeros in the
   reference build. The port had hidden it, and now draws it at the top-left corner, as the original does.

## Choices and adaptations in the page

Each is also in `app.mjs`'s comments.

- **Input timing.** Events are queued and handed to the game at the start of the next frame, as `SDL_PollEvent` does.
  Coalesced pointer moves are all delivered, so strokes sample the same points SDL would.
- **The seed.** `srand(SDL_GetTicks())` becomes the milliseconds since the page started. The debug view shows it, and
  `?seed=` replays it (owner decision of 2026-12-07).
- **Frame timing.** A frame runs when at least 16 whole milliseconds have passed, as in `main()`. A display faster than
  60 Hz skips its in-between refreshes.
- **A hidden tab.** When the tab returns, the clock restarts from that moment instead of handing the game the whole
  absence as one frame. A hidden tab gets no frames at all.
- **Q and K.** Q (quit) is not forwarded. K (save the level to the game's folder) has nowhere to write. Saving from
  the editor was out of M2's scope.
- **Touch.** A press draws. Every key has a button, and the editor's keys appear in edit mode. Among them, the **Move**
  switch makes presses act as the right button, which picks objects up and moves them; leaving edit mode turns it off.
  Outside the editor the right button only cycles the pen, which A, S and B already do. The key letters on the buttons
  are hidden on touch screens.
- **Debug view.** Seed, frame rate, the editor's flag line and the game's log. It opens with the backtick key only:
  no button, since players do not need it.
- **Canvas.** It is 1024×768, the release's own `caph.conf`, scaled to fit.
- **Languages.** The page's own words are in English and Italian. The game draws no text, so a language never
  changes a picture.

## Not compared, and open points

- **The pointer layer.** Mapping client coordinates to the canvas, coalesced events and touch are not compared with
  SDL. The game is compared from the events onward.
- **Real time.** The scripts run on a virtual clock in 16 ms frames. Frames of 17 ms or more, which a real display
  produces, go through the same code but are not in the scripts.
- **Other OpenGL drivers.** The pictures are llvmpipe's. On a hardware driver the original itself may differ by a pixel
  on line ends or texel ties.
- **The release's `-ffast-math` build.** It is built but not used. Its physics differs from the strict build in two
  places, documented in M1.
- **The Windows build** was not run (owner decision).
- **The licence of the maps and pictures** remains an inference ([`../m1/LICENSE-AUDIT.md`](../m1/LICENSE-AUDIT.md)).
  The owner chose to ship `paper.png`.

## Reproduce

```sh
npm install && npm run check                                   # lint, all tests (about a minute)
npm run dev                                                    # http://localhost:8094/
# the oracle (WSL Debian, see docs/m1/ORIGINAL-BUILD-REPORT.md for the base build)
wsl -d Debian -- bash tools/oracle/fetch-osmesa.sh
wsl -d Debian -- bash tools/oracle/build-game-gl.sh
CAPH_GL=1 bash tools/oracle/run-game.sh tools/oracle/game-scripts/edges.txt /tmp/caph-gl/edges   # inside WSL
node tools/game-replay.mjs tools/oracle/game-scripts/edges.txt <that folder>/trace.jsonl
node tools/picture-compare.mjs tools/oracle/game-scripts/edges.txt <that folder> --diff <out>
node tools/evidence-images.mjs <run folders>... evidence/game-gl   # refresh the committed evidence
```
