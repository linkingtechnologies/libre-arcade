# Caph 1.1: building and running the original (M1)

The original C program was built from the verified release tarball (`reference/caph-1.1`, never modified: the build
works on a copy) and run, both as the complete game and as a physics-only harness. Everything below was executed on
2026-12-07. Every result cited here is in `evidence/` or reproducible with the commands at the end.

## Environment

| | |
|---|---|
| Host | Windows 11 (10.0.26300), x86-64 |
| Build and run | WSL 2, Debian 12, kernel 5.15.146.1-microsoft-standard-WSL2 |
| Compiler | gcc (Debian 12.2.0-14+deb12u1) 12.2.0, target x86_64-linux-gnu (SSE2 floating point, no x87) |
| C library | glibc 2.36 (Debian GLIBC 2.36-9+deb12u14) |
| SDL | 1.2.14 (tarball dated 2009-10-19; the Windows release bundles an SDL.dll dated 2009-10-17), static, built from source |
| libpng / zlib | 1.2.44 (tarball dated 2010-06-26) / 1.2.5 (tarball dated 2010-04-20), static, built from source |

The libraries are period versions, built by `tools/oracle/build-deps.sh` into `~/.cache/caph-oracle/deps`. The script
downloads them and checks their SHA-256 (SOURCE-MANIFEST.json, `build_dependencies`). zlib 1.2.5's `make install`
fails with `--static` on this system, so the script copies `libz.a` and its headers by hand.

## What was built (`tools/oracle/build.sh`)

| Binary | Sources | Flags | SHA-256 |
|---|---|---|---|
| `harness-original` | `phys.c`, `maps.c` unmodified + `tools/oracle/harness.c` | the release's defaults from `src/confg`: `-Wall -O3 -ffast-math -pipe -g3 -std=c99 -D_XOPEN_SOURCE=600 -D_OPENGL` | `61f506666737937940f6384754155bee06f935b545bb2e1637da911ea0ff7755` |
| `harness-strict` | same | `-ffast-math` removed, `-ffp-contract=off` added | `ff3b515dc14d76469d571c19454a1e49a23a0410f554622180ca0296c493548c` |
| `harness-strict-instr` | `phys.c` + `tools/oracle/instrument.patch` | strict | `0b4fab7a5fa3f73600cfb9ca0fa316d28e4125b4a8f95788217b7db8bc035298` |
| `harness-original-instr` | `phys.c` + `instrument.patch` | original | `9fa5d8982638a128bcbdd18815f1a2a3d18c1233bdb6437dbf3ce9737a06289d` |
| `harness-original-o2` | same as `harness-original` | the release flags with `-O2` instead of `-O3` | `a5a1a0be9438a647083cd2170f3ca5d1080069e21c2b13406b6438d3eb548859` |
| `game/caph-1.1/bin/caph` | the whole program, built by its own `confg` and `build` scripts | release defaults; `-D_OPENGL` off (see patches) | `d7f4217fc78722da5f49412b43589358eb31eb7b605792a630c553819bad3400` |

Binary hashes are specific to this toolchain and machine. Two consecutive runs of `build.sh` gave the same hashes.
An earlier build in the same session, made before the last edit of `harness.c` (a header include), had different
harness hashes and the same game hash. All 164 native traces in use (41 scenarios × 4 variants) were re-run with the
binaries above and are byte-identical to the earlier ones. The harness links `phys.o` and `maps.o` exactly as the
compiler produced them. It drives the engine only through the public functions of `phys.h`/`maps.h` and wraps `rand()`
(`-Wl,--wrap=rand`) only to count calls.

### Patches (separate files, none applied to `reference/`)

- **`tools/oracle/instrument.patch`**: adds two counters to `phys.c`, `phys_trace_cd[]` (contacts resolved in each
  collision pass) and `phys_trace_passes`. They are written in `phys_update_all()` and never read by the engine. The
  instrumented and plain builds were compared on all 41 scenarios: their traces are identical in both the strict and
  the original flavour (evidence/parity-report.json, `strictVsStrictInstr`, `originalVsOriginalInstr`), so the
  instrumentation does not change any result.
- **`tools/oracle/confg-no-opengl.patch`**: comments out `-D_OPENGL` and the GL library lines in `src/confg`. This is
  the option the README documents ("If you do not want compile Caph with OpenGL comment out appropriate line in
  'confg' script"). It selects the game's software renderer (`draw.c`'s `#ifndef _OPENGL` code), which works with
  SDL's dummy video driver. `_OPENGL` appears only in `caph.c` and `draw.c`. `phys.c` and `maps.c` do not depend on it.
- **`tools/oracle/game-shim.c`** (link-time, not a source patch): wraps `SDL_GetTicks`, `SDL_Delay`,
  `SDL_PollEvent`, `SDL_Flip` and `SDL_Init` (`-Wl,--wrap=...`).
  - Virtual clock starting at 1000 ms. `caph.c` waits with `SDL_Delay(1)` until 16 ms have passed, so every frame is
    exactly 16 virtual ms.
  - Scripted input events, one file per run (`tools/oracle/game-scripts/`).
  - Screenshots via `SDL_SaveBMP` and one summary line per frame (`CAPH_TRACE`).
  - The dummy driver is forced.
  - Because `main()` seeds `srand(SDL_GetTicks())`, the seed is also fixed.

### Floating-point configuration

- The release flags include `-ffast-math`, which lets gcc reassociate and replace float operations. On x86-64 every
  float operation runs in SSE registers in single precision; there is no x87 excess precision.
- `harness-strict` is the same source with one IEEE-754 single-precision operation per C operation. That is the exact
  target of the JavaScript translation.
- `tools/oracle/fastmath-study.sh` (output in `evidence/fastmath-study.txt`) recompiles `phys.c` with each part of
  `-ffast-math`. Neither `-ffinite-math-only` nor `-freciprocal-math` alone changes any result. `-fassociative-math`
  does. `-ffast-math` minus `-freciprocal-math` reproduces the release build in 3 of 5 scenarios. **`-O2 -ffast-math`
  gives a third set of numbers, different from both.** The release build's exact bits depend on the compiler's
  optimisation choices, not only on the source. PHYSICS-PARITY-REPORT.md draws the consequences.
- **The Windows release was not built or run.** `caph-1.1-mingw32.zip` contains a mingw32 build (i386, gcc 3.4.5
  runtime strings, msvcrt `rand()` with `RAND_MAX` 32767). On 32-bit x86 that compiler may use the x87 FPU, whose
  results differ again. Running the downloaded `caph.exe` is outside what this work does with untrusted binaries. A
  person can run it on Windows to compare by eye.

## Running the game

Runs are reproducible bit for bit. The `objects` script was run twice: all 6 screenshots (SHA-256 of the BMPs) and
the per-frame trace are identical between the runs.

| Run | Script | Frames | What it shows |
|---|---|---|---|
| `levels` | `levels.txt` | 25 levels | N pressed 24 times; every level drawn at once and captured |
| `progression` | `progression.txt` | 901 | level 1 drawn stroke by stroke, an object drawn and dropped, the level won, level 2 loaded |
| `objects` | `objects.txt` | 290 | on level 2: a solid (A), a rope (S) and a bendable (B) drawn; D deletes the last; T stops time; R reloads |

Committed evidence per run (`evidence/game/<run>/`): `contact-sheet.png` (every screenshot at quarter scale, file
order), `manifest.json` (SHA-256 of each full-size BMP), `trace.jsonl.gz` (one line per frame: frame, virtual ms,
map size, play/fail, object count, state hash), `stdout.txt`, `stderr.txt`. Full-size lossless PNGs are written to
`evidence/game/local/` (not committed; about 300 KB each).

### Observations, each with its evidence

- **Resolution and coordinates.** No `~/.caph.conf` exists (HOME points to an empty folder; stderr shows the expected
  `fopen` error). The game reads the release's `share/caph/caph.conf`, `1024 768 0`: a 1024×768 window. Every map
  declares `display 1024 768`, so screen pixels and map units coincide. `caph.c` scales mouse coordinates by
  `map_w / screen_w` for drawing.
- **No menu.** The program starts directly on level 1 (`start.map`; first line of every `stdout.txt`). There is no
  title screen or menu in 1.1; levels change with N/M or by winning.
- **Level order.** The 25 levels load in `maps.list` order, start … downfall (`levels/stdout.txt`; also checked by
  `test/maps.test.mjs`).
- **Drawing of a level.** A level appears stroke by stroke, one segment per 10 ms of `phys_update` time
  (`GLOB_PAINT_DELTA`). `progression` captures it mid-way at frame 120 (`prog-01-drawing-in`). Releasing the left
  button calls `phys_draw_paint_flush()` and shows the rest at once (used by `levels`).
- **Creating objects.** A left-button stroke becomes an object on release when it has more than 2 points. In
  `objects`, the object count goes 66 → 67 (solid, frame 28) → 68 (rope, frame 50) → 69 (bendable, frame 68).
- **Deletion.** D at frame 171 removes the last object: 69 → 68 (frame 171).
- **Pause.** T at frame 175 stops time: the state hash is constant over frames 176–260 (85 frames, 1 distinct hash).
  T again at frame 261 resumes: 18 distinct hashes over frames 262–279.
- **Restart.** R at frame 280 reloads the level: 66 objects and the state hash `7a14c8c6`, the same as right after
  the level was first loaded (frame 5).
- **Collision, completion and progression.** In `progression` the drawn object (frame 319, 44 objects) falls onto the
  red and green letters. The play condition is set at frame 336 (virtual time 6392 ms). Level 2 is loaded at frame 461
  (8392 ms, 2000 ms later, as `caph.c` waits `play_cond_time > 2000`). Screenshots `prog-06-contact`, `prog-07-fade`
  (fading) and `prog-08-next-level`.
- **Ropes, tearing, bending** were exercised through the harness rather than through drawn input, with exact control
  of the geometry (PHYSICS-PARITY-REPORT.md, scenarios 07, 08, 08b, 09). The game run shows a rope and a bendable
  object created and falling (`obj-02`, `obj-03`).
- **Failure.** Covered by harness scenario 12 (the player leaves the map and `phys_fail_check` sets the fail
  condition). `caph.c` then reloads the same level after 2 s (`maps_load_this()`, read in the source, not run in the
  game).

## Reproduce

From the `caph` folder, on Windows with WSL (Debian) or on Linux:

```sh
bash tools/oracle/build-deps.sh                      # once: SDL, zlib, libpng into ~/.cache/caph-oracle/deps
bash tools/oracle/build.sh                           # harnesses and the game into ~/.cache/caph-oracle/build
bash tools/oracle/run-game.sh tools/oracle/game-scripts/progression.txt /tmp/caph-run/progression
bash tools/oracle/run-game.sh tools/oracle/game-scripts/objects.txt /tmp/caph-run/objects
bash tools/oracle/run-game.sh tools/oracle/game-scripts/levels.txt /tmp/caph-run/levels
node tools/evidence-images.mjs /tmp/caph-run/progression /tmp/caph-run/objects /tmp/caph-run/levels evidence/game
bash tools/oracle/fastmath-study.sh > evidence/fastmath-study.txt
```

On Windows, call the shell scripts through `wsl -d Debian -- bash /mnt/c/.../caph/tools/oracle/<script>`. In Git
Bash, set `MSYS_NO_PATHCONV=1` so that `/mnt/c/...` paths are not rewritten. Run `node` on the Windows side with the
run folder's Windows path.
