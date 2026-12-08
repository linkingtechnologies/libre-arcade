# Provenance

## What this is

*Caph* is a physics sandbox game by Roman Belov (SourceForge user `amaora`), written in C99 with SDL 1.2 and an
optional OpenGL renderer. Version 1.0 was committed on 2010-09-11 ("Released 1.0 version", 1ec9b33). Version **1.1**,
the one followed here, is the release `caph-1.1.tar.bz2` on SourceForge, whose files carry tar timestamps of
2010-10-25. Its content is the author's commit ea84a0a of 2010-10-16 ("Improved one of maps").

This folder is a **port** (the collection's first kind): the original C is kept under `reference/`, and the
JavaScript is a function-by-function translation checked against the compiled original: the physics engine and the
map code (milestone M1), the game loop, input and OpenGL drawing, and the playable page (milestone M2).

## The original, and how it was verified

| Thing | Where it comes from | Evidence |
|---|---|---|
| `reference/caph-1.1.tar.bz2` | `https://downloads.sourceforge.net/project/caphgame/caph/caphgame-1.1/caph-1.1.tar.bz2`, fetched 2026-12-07 | 685 093 bytes, SHA-256 `6415970e7d32aefc6da2740f931052be8741d3f6663910a36962400b7b9a7ae8`. The same SHA-256 and size are in FreeBSD's `games/caph/distinfo`; the same SHA-512 is in Arch Linux's PKGBUILD; the M0 audit's SHA-256 and MD5 (from FreshPorts) agree. Three independent sources. |
| `reference/caph-1.1/` | the tarball, extracted, never modified | `test/reference.test.mjs` checks every file's hash against `docs/m1/SOURCE-MANIFEST.json` |
| `reference/caphgame-code.bundle` | a mirror clone of `https://git.code.sf.net/p/caphgame/code` (all refs; master 2517103, devel 2716f7b) | SHA-256 `a5e91684e533e58e0d9d09d0fdff9b8614011868894e10c84a0ef85e107cbce9`. Commit ea84a0a, checked out, equals the extracted tarball apart from two `.gitignore` files the tarball leaves out. The repository has no tags. |
| `public/maps/` | the release's `share/caph/maps/`, copied | byte-identical (`test/maps.test.mjs`); each map also round-trips through the parser and writer byte for byte |
| `public/img/` | the release's `share/caph/paper.png`, `brush.png`, `icon.png`, copied | byte-identical (`test/page.test.mjs`) |
| `LICENSE` | the release's `doc/caph/COPYING` | hash checked by `test/reference.test.mjs` |

Kept locally and not committed (`reference/local/`, ignored), as comparison evidence only:

- the **Windows release** `caph-1.1-mingw32.zip` (SHA-256 `b5ac9aaa…8517`, equal to the hash SourceForge lists). Its
  `doc/` and `share/` are byte-identical to the tarball's. Its executable and DLLs were **not run**.
- the **AmigaOS 4 port** `caphgame.lha` from os4depot, a third-party port of 1.0: its sources equal commit 1ec9b33
  apart from the data path.
- the **OS/2 fork** of OS2World on GitHub (tags `1.1` c4b71c6 and `1.1r3` 99e42f7): `phys.c` and all 25 maps are
  identical to 1.1.

Every URL, size, date and hash is in [`docs/m1/SOURCE-MANIFEST.json`](docs/m1/SOURCE-MANIFEST.json).

## What is new here

| Thing | What it is | How it is checked |
|---|---|---|
| `public/src/phys.mjs`, `maps.mjs` | translations of `src/phys.c` and `src/maps.c` | identical traces to the C built with strict IEEE single precision on 41 scenarios (`docs/m1/PHYSICS-PARITY-REPORT.md`) |
| `public/src/rand.mjs` | glibc's TYPE_3 `rand()` and msvcrt's LCG | glibc: against the native harness for three seeds; msvcrt: against its published first values only |
| `tools/oracle/` | `harness.c`, `game-shim.c`, `instrument.patch`, `confg-no-opengl.patch`, build and run scripts | the instrumented and plain builds give identical traces; the patches are separate files and never applied to `reference/` |
| `tools/`, `scenarios/`, `test/`, `diagnostic/`, `scripts/serve.mjs` | the comparison and test tooling, the diagnostic page, the collection's static server | `npm test`, `npm run lint` |
| `public/src/game.mjs`, `render.mjs`, `png.mjs` | translations of `src/caph.c` and of `src/draw.c`'s OpenGL path, drawn by the rules of Mesa 22.3.6's llvmpipe; libpng's decoding of the two images | the same state as the original's OpenGL build (strict IEEE) on every frame of four input scripts, and identical pixels on all 53 of their screenshots (`docs/m2/M2-REPORT.md`, `test/game-gl.test.mjs`) |
| `public/index.html`, `public/src/app.mjs`, `scripts/build.mjs` | the page and the collection's build | `test/page.test.mjs`; the pointer and touch layer is not compared with SDL |
| `tools/oracle/fetch-osmesa.sh`, `build-game-gl.sh`; the OpenGL part of `game-shim.c` | the original's OpenGL build, run headless on OSMesa | the Debian packages are pinned by SHA-256; the textures are kept uncompressed, as `docs/m2/RENDERER.md` explains |
| `tools/game-core.mjs`, `game-replay.mjs`, `picture-compare.mjs`, `game-scripts/edges.txt` | the replay and picture comparisons, and a fourth input script | `npm test` |
| `evidence/` | parity results, the float flag study, contact sheets and traces of the original game running (`game/`: software renderer, M1; `game-gl/`: OpenGL, M2) | produced by the commands in the two reports |
| `screenshots/` | pictures for the catalog | drawn by the port, equal to the original's by the comparison above |

## Licence

Every source file of the release says "either version 3 of the License, or (at your option) any later version", so
the later-version permission is **explicit in the files themselves**, not assumed. The Arch Linux package labels it
`GPL-3.0-only`; that is a downstream label, contradicted by the headers. The maps and the three images carry no notice
of their own; their status is an inference, set out in [`docs/m1/LICENSE-AUDIT.md`](docs/m1/LICENSE-AUDIT.md). The
port and all new files are `GPL-3.0-or-later`; `public/src/render.mjs` also carries the MIT notices of the Mesa code
whose rules it transcribes (`THIRD_PARTY_NOTICES.md`).
