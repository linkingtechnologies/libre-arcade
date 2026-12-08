# Caph 1.1: physics engine audit (M1)

The engine is `src/phys.c` (1741 lines) and `include/phys.h` of the release, about 1500 lines of plain C99 with no
external physics library. This is a reading of that code, every statement checked against the running original through
the parity harness (PHYSICS-PARITY-REPORT.md). The function-by-function correspondence with the JavaScript is
C-TO-JS-MAPPING.md.

## Model

A position-based (Verlet) point-and-link engine:

- **Object** (`concave_t`): an array of points `pts[]` with their previous positions `last[]`, an array of distance
  links `lns[]`, flags, and a bounding box. Every drawn stroke is one object; its points are the stroke's samples.
- **Link** (`link_t`): two point pointers `beg`, `end`, a rest length `dist` and a weight `wght` (the share of the
  correction applied to `beg`; `end` gets `1 - wght`).
- **World**: a circular doubly linked list of objects with a head pointer `all`. New objects are inserted right
  after the head (`all_list_insert`). **List order decides the order of integration, constraint relaxation and
  collision pairs, and so changes the results.** The translation keeps the same list.

## Object types and flags (`phys.h`)

| Flag | Value | Meaning |
|---|---|---|
| (none) | 0 | solid: every pair of points linked (`pt*(pt-1)/2` links), weight 0.5 |
| `CONCAVE_CONST` | 0x10 | motionless: no integration, no links, collides as an obstacle |
| `CONCAVE_SOFT` | 0x20 | rope/wire: links between consecutive points only; gets `TEARABLE` on insertion |
| `CONCAVE_BEND` | 0x40 | bendable: like a solid, but rest lengths adapt (20 % of any deviation above 1 unit) |
| `CONCAVE_PHANTOM` | 0x80 | decoration (letters, arrows): no physics at all; colour bits 0x100/0x200/0x400 |
| `CONCAVE_FLY` | 0x10000 | flying: clamped random drift instead of gravity (`phys_fly`), wraps around the map edges |
| `FLAG_BKGROUND` | 0x1 | drawn in the background style |
| `FLAG_LOOP` | 0x2 | rope closed with a loop link of rest length 16 |
| `FLAG_TEARABLE` | 0x4 | links can tear (set for every rope) |
| `FLAG_NOCROSS` | 0x8 | no joint links with crossed strokes (editor H key) |
| `FLAG_PLAYER` / `FLAG_TARGET` | 0x1000 / 0x2000 | the red and the green object |

## One step (`phys_update_all`, 1/128 s)

1. **Integration**, in list order, skipping const and phantom objects. `phys_verlet`: `p += (p - last) + (0, g)` with
   `g = 0.1` units per tick² (`phys_g`), no damping. Flying objects use `phys_fly`: velocity clamped to
   `±phys_f` (0.25) horizontally, `-phys_f … +phys_f·kv` vertically (`kv = 1 + 0.05·(pt & 7)`), and with
   probability 16/256 per point a random kick from two more `rand()` calls.
2. **Constraints**: 8 passes (`PHYS_LINK_PASSES`) over all objects in list order, each object's links in array order
   (`phys_links`). It moves each end along the link direction:
   - **solid**: `diff = (rest - d) / 2`;
   - **bend**: first `rest += 0.2·(d - rest)` when `|d - rest| > 1`, then like a solid;
   - **rope**: `diff = rest - d` (not halved). **Tearing:** when `|rest - d| > 20`, `end` is set to `beg` and
     `rest` to 0, which disables the link from the next pass on (`beg == end` is skipped). The correction of the pass
     that tears it still uses the old `end`, held in a local variable. The translation keeps this.
   - Links of zero current length divide by zero (`dx /= dist`); see "Degenerate input".
3. **Pick**: in edit mode, the picked point is set to the mouse position (`glob_pick`).
4. **Bounding boxes and leaving the map**, in list order (the next object is saved first because the current one may
   be removed):
   - An object whose box lies entirely outside `0 … map_w, 0 … map_h` (`phys_bbox_away`) is wrapped to the opposite
     edge if it flies (`phys_reverse`).
   - Otherwise it is removed, with every link of other objects that points into it (`phys_remove_links`), and
     `phys_fail_check` runs: if the removed object carried the player or target flag and no remaining set of objects
     has both flags, the fail condition is set.
5. **Collisions**: up to 8 passes (`PHYS_CCD_PASSES_MAX`), repeated while the previous pass resolved any contact
   (`glob_cd`). Each non-phantom object is tested against every other in list order (`phys_collise_all`): bounding
   boxes first, then point-against-segment in both directions with continuous detection along the point's motion
   (`phys_ccd_point_line`) and a push-out with bias 0.2 and a tangential friction term (`phys_push_point_line`). A
   collision between an object carrying `PLAYER` and one carrying `TARGET` (flags combined) sets the **play
   condition**: both objects become flying with no links.

## Time (`phys_update`)

`adt += dt`; `adt` is capped at `4·PHYS_DELTA`; then `while (adt > PHYS_DELTA)` runs one step and subtracts
`PHYS_DELTA`. Because of the strict `>`, a call makes **at most 3 steps** and always leaves more than 0 and at most one
`PHYS_DELTA` in the accumulator. The game calls `phys_update(dt·0.001f)` once per frame with `dt` in integer
milliseconds, at least 16 (`caph.c` waits until 16 ms have passed): 2 steps per frame, sometimes 1 or 3. With time
stopped (T) it is not called. A separate counter (`glob_paint_*`, 10 ms) reveals a newly loaded level stroke by
stroke.

## Floating point

Everything in `phys.c` is `float`: variables, literals (all with the `f` suffix), `sqrtf` (12 calls) and `fabsf`;
there is no `double` and no other math function. The int → float conversions are `(float)(pt & 7)`, `(float)map_w`,
`(float)map_h`, `(float)n` and `rand() / (float)RAND_MAX`. With glibc, `(float)RAND_MAX` is 2^31 and the
conversion of `rand()` rounds.

- **Strict build** (one IEEE single-precision operation per C operation): JavaScript reproduces it bit for bit by
  computing each operation in double and rounding with `Math.fround`. For +, -, ×, ÷ and square root of float
  operands this double rounding gives the correctly rounded single result, because double has more than 2·24+2
  significand bits. **`Math.fround` is therefore applied after every float operation, not "only where justified":**
  it is what makes every operation single precision. This is verified on all 41 scenarios.
- **The release build** uses `-O3 -ffast-math`. The compiler then reassociates sums and products and may use
  reciprocals, so its rounding differs from strict IEEE in ways no source-level translation can reproduce. The flag
  study shows that the result also changes with `-O2` (ORIGINAL-BUILD-REPORT.md). The Windows release, built by mingw
  gcc 3.4.5 for i386, probably computes with the x87 FPU and differs again (not run).

## Random numbers

Only `phys_fly` calls `rand()`. `main()` seeds it once with `srand(SDL_GetTicks())`, the milliseconds since start-up,
so **flying objects move differently on every run of the original**. A port has no single "correct" random sequence to
match. What it must match is the generator's distribution and the call pattern: per point, one test
`(rand() & 255) < 16`, and on success two more calls.

- **Linux builds**: glibc's `rand()` (TYPE_3 additive feedback, `RAND_MAX = 2^31 - 1`). `GlibcRandom` in
  `public/src/rand.mjs` reproduces it exactly: checked against the native harness for seeds 1, 12345 and 4294967295
  (scenario 14, 64 values each) and through every call made in scenarios 11 and the levels with flying objects.
- **Windows release**: msvcrt `rand()` (LCG, `RAND_MAX = 32767`). `MsvcrtRandom` implements it (first values for
  seed 1: 41, 18467, 6334, 26500, 19169, test/rand.test.mjs). Not compared with the running Windows program.
- Levels with flying objects: winter (72), downfall (57) (LEVEL-INVENTORY.csv).

## Degenerate input

A stroke whose points coincide gives a link of length zero. `dx /= dist` is then 0/0, a NaN, and the object's
coordinates become NaN in both the original and the translation (scenario 15). What happens next depends on the float
mode:

- `phys_bbox` starts from min = +4096, max = -4096 and replaces a bound only when a comparison is true. With NaN
  points no comparison is true under strict IEEE rules, so the box stays inverted: its minimum (4096) lies beyond the
  map. The object is removed as gone away at the next step (JavaScript and strict build: deleted at tick 2).
- `-ffast-math` includes `-ffinite-math-only`, which lets the compiler assume there are no NaNs and compile these
  comparisons differently (for instance as min/max instructions). The release build keeps the object (observed; the
  exact instruction sequence was not disassembled).

The game's stroke sampling (`phys_paint_move` in `caph.c`) only adds a point after a minimum distance, so drawn
strokes should not produce this. It matters for the editor and for map files. M2 should keep the strict behaviour and
document it (M2-ROADMAP.md).

## Changes from 1.0 to 1.1 in the engine

Compared with the 1.0 sources (SourceForge commit 1ec9b33, and the AmigaOS port based on it):

- wrapping and leaving the map use the map size (`map_w`, `map_h`) instead of the screen size;
- 1.0 scaled gravity and the flying speed (`phys_g`, `phys_f`) by the screen resolution; 1.1 has fixed values in
  map units.

The OS/2 fork (1.1r3, 2026) has `phys.c` identical to 1.1.

## Cost

A solid of n points has n(n-1)/2 links, relaxed 8 times per step. A drawn 80-point scribble has 3160. The collision
test is pairwise over objects with a bounding-box filter. Measured on the test machine (Node 24, no tracing, 1024 steps after 64
warm-up steps from each level's start):

- median 0.93 ms per step over the 25 levels;
- slowest: supermassive.map (3.8 ms), tech.map (3.2 ms), loop2.map (3.1 ms) and wind.map (2.8 ms).

At 2 steps per 60 fps frame, the slowest level needs about 7.6 ms of a 16.7 ms frame here. Slower devices, and levels
where players draw large scribbles, need measuring in M2.
