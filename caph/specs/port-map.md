# Port map

Original: `reference/caph-1.1/` (Caph 1.1, C99). Port: `public/src/phys.mjs` (from `src/phys.c`),
`public/src/maps.mjs` (from `src/maps.c`), `public/src/rand.mjs` (the C library's `rand()`), and since M2
`public/src/game.mjs` (from `src/caph.c`), `public/src/render.mjs` (from `src/draw.c`) and `public/src/png.mjs`.

The function-by-function tables, the translation rules and the float rounding policy are in
[`../docs/m1/C-TO-JS-MAPPING.md`](../docs/m1/C-TO-JS-MAPPING.md) and
[`../docs/m2/C-TO-JS-MAPPING.md`](../docs/m2/C-TO-JS-MAPPING.md). This file keeps the collection's usual name and
records the verification level.

## Verification level

Following the collection's hierarchy (root `AGENTS.md`):

- **Level 1, executable oracle, for the physics engine and the map loader.** The unmodified C is compiled and run by
  `tools/oracle/harness.c`; JavaScript and C write the same trace format, compared line by line over 41 scenarios.
  Against the strict IEEE build the traces are identical bit for bit. Against the release build (`-O3 -ffast-math`)
  the brief's tolerances apply and pass, with two documented exceptions
  ([`../docs/m1/PHYSICS-PARITY-REPORT.md`](../docs/m1/PHYSICS-PARITY-REPORT.md)).
- **Level 1 for glibc `rand()`**, against the native harness (three seeds, and every call in the scenarios with flying
  objects).
- **Level 2 for msvcrt `rand()`**: an arithmetic check only. Its first five values for seed 1 (41, 18467, 6334, 26500,
  19169) follow from the LCG and match the widely published sequence; the Windows program itself was not run.
- **Level 1 for the map files**: all 25 parse into the same initial state as the C loader (identical state hash), and
  the writer reproduces every file byte for byte.
- **Level 1 for the game loop and input** (`caph.c`): the original's OpenGL build, strict IEEE, run under four input
  scripts on a virtual clock; the per-frame state equals the port's on all 2,191 frames.
- **Level 1 for the drawing** (`draw.c`, OpenGL path): the same runs' 53 screenshots, drawn by Mesa 22.3.6's llvmpipe,
  equal the port's pixel for pixel ([`../docs/m2/RENDERER.md`](../docs/m2/RENDERER.md)). The oracle is that one
  OpenGL implementation; another driver may differ by a pixel, the original included.
- **Not compared:** the page's pointer and touch layer (`app.mjs`), frames longer than 16 ms, the software renderer
  (not translated: the port follows the OpenGL build, the release's default).
