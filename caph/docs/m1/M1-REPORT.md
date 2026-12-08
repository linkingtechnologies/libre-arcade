# Caph 1.1: M1 report (original recovery and physics core parity)

Date: 2026-12-07. Scope: the M1 brief, read together with the M0 audit (`CAPH-1.1-M0-AUDIT.zip`, verdict HOLD). M2 was
not started.

## Verdict: CONDITIONAL GO for M2

Every M1 deliverable exists, and every row of the acceptance table passes. The JavaScript engine equals the original
C, compiled with strict IEEE single precision, bit for bit on all 41 scenarios. The licence is explicit in the source
headers. Two conditions are left, both decisions for the owner rather than defects:

1. **Accept strict IEEE as the reference arithmetic**, with its two documented differences from the `-O3 -ffast-math`
   release build (exception A, one extra rope tear in the supermassive level; exception B, a NaN object the release
   build keeps). The release build is not a stable reference: the same source at `-O2` disagrees with it as much as
   JavaScript does, and agrees with JavaScript on B.
2. **Decide on `paper.png`** (keep it with its licence inferred, or draw a replacement) before M2 ships the page.

**Both conditions were settled by the owner on 2026-12-07:** strict IEEE is the reference, and `paper.png` is kept
with its inferred licence documented. The owner also chose glibc's generator seeded from the time, and not to run the
Windows build. M2 can start from M2-ROADMAP.md without further decisions.

## Provenance (M1.1)

- **Release.** `caph-1.1.tar.bz2` from SourceForge: 685 093 bytes, SHA-256 `6415970e…7ae8`, MD5 `dbc2cfbb…77b9`.
  It agrees with three independent records: FreeBSD ports `distinfo` (SHA-256 and size), Arch Linux's PKGBUILD
  (SHA-512), and the M0 audit's FreshPorts values. Committed unmodified in `reference/`, with its extraction.
- **Repository.** The author's SourceForge git (`https://git.code.sf.net/p/caphgame/code`) has no tags. Release 1.1
  is commit **ea84a0a3c339a7db681aaf7c54a82149c7eba9dd** (2010-10-16): its checkout equals the tarball apart from two
  `.gitignore` files. The repository is committed as a bundle with all refs (master 2517103, devel 2716f7b).
- **Windows release.** `caph-1.1-mingw32.zip`, 1 002 374 bytes, SHA-256 equal to the one SourceForge lists. Its data
  and documents are byte-identical to the tarball's. Kept locally, **not run** (untrusted executables).
- **Derivatives.** The OS/2 fork (pinned at tags `1.1` c4b71c6 and `1.1r3` 99e42f7) has `phys.c` and all 25 maps
  identical to 1.1. The AmigaOS 4 port is of 1.0 (commit 1ec9b33). Both kept locally for comparison only.
- All URLs, dates, sizes and hashes: [`SOURCE-MANIFEST.json`](SOURCE-MANIFEST.json).

## Licence decision (M1.2)

GPL-3.0-or-later. The "or any later version" clause is **explicit** in all 8 source files; `COPYING` is the GPL v3
text. The maps (26 files) and the three images have no notice. They are classified by **inference**, as the author's
data in an all-GPL release committed by the author. M1 ships the maps unchanged and no images. There is no material
blocker. File by file: [`LICENSE-AUDIT.md`](LICENSE-AUDIT.md), [`LICENSE-INVENTORY.csv`](LICENSE-INVENTORY.csv)
(44 files, 9 with explicit evidence). Third parties: [`../../THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md).

## Build outcome (M1.3)

Built and run in WSL (Debian 12, gcc 12.2, glibc 2.36) against SDL 1.2.14, libpng 1.2.44 and zlib 1.2.5, built from
their tarballs with SHA-256 checks.

- Physics harness: release flags, strict IEEE, both with and without the separate instrumentation patch, plus the
  release flags at `-O2`.
- The complete game, headless: SDL's dummy driver and the software renderer (the README's documented no-OpenGL
  option), a virtual clock, scripted input.

Three scripted game runs (levels, progression, objects) show drawing, object creation, deletion, pause, restart,
winning and level change. Their screenshots and traces repeat bit for bit.
Details: [`ORIGINAL-BUILD-REPORT.md`](ORIGINAL-BUILD-REPORT.md).

## Harness, translation, RNG (M1.4, M1.5)

- **Harness.** `tools/oracle/harness.c` drives the unmodified `phys.c`/`maps.c` through their public API and writes
  JSON lines with float bit patterns, an FNV-1a state hash, events and `rand()` counts. 41 scenarios cover all 12 of
  the brief's types (table in [`PHYSICS-PARITY-REPORT.md`](PHYSICS-PARITY-REPORT.md)), plus degenerate input and the 25
  levels.
- **Translation.** `public/src/phys.mjs`, `maps.mjs` and `rand.mjs` are vanilla ES modules with no rendering and no
  input. The mapping is in [`C-TO-JS-MAPPING.md`](C-TO-JS-MAPPING.md). `Math.fround` is applied after **every** float
  operation. That is what makes each operation single precision, and the bit-exact result shows it is both necessary
  and sufficient. Engine analysis: [`PHYSICS-ENGINE-AUDIT.md`](PHYSICS-ENGINE-AUDIT.md).
- **RNG.** The original seeds from `SDL_GetTicks()`, so its flying objects differ on every run. glibc's `rand()` is
  reproduced exactly; msvcrt's is implemented and checked arithmetically only.

## Parity results (M1.6)

| Check | Result |
|---|---|
| JavaScript vs strict C, 41 scenarios, 36 307 trace lines | **41 / 41 identical** (NaN compared as NaN in scenario 15) |
| Acceptance table vs release build, 8 criteria | **8 / 8 pass**; two documented exceptions (A, B) |
| Events vs release build | same sequence and ticks in 38 / 40 scenarios (the 2 are A and B) |
| Instrumented vs plain builds | identical, both flavours, 41 / 41 |
| Native reproducibility | 164 / 164 traces byte-identical across runs |
| Mutation check (`PHYS_PUSH_BIAS` 0.2 → 0.2001) | tests fail at the first contact |
| `npm test` | **60 tests, 60 pass, 0 fail** |
| `npm run lint` | clean |

Chaotic divergence is told apart from error by an exact criterion: equality with the strict build. The release build's
own `-O2`/`-O3` disagreement is of the same size as its disagreement with JavaScript. Machine-readable results:
[`../../evidence/parity-report.json`](../../evidence/parity-report.json).

## Level coverage (M1.7)

25 of 25 levels inventoried in `maps.list` order, in [`LEVEL-INVENTORY.csv`](LEVEL-INVENTORY.csv): objects, points,
links, flags and file layout.

- The format is documented, including its two layouts: 13 maps converted in 2009 and 12 saved by the 1.1 editor.
- The standalone parser and writer round-trip all 25 files byte for byte.
- Each level's loaded state equals the C loader's.
- Each level runs 1024 ticks in the parity suite.
- No level was changed.

## Diagnostic harness (M1.8)

`diagnostic/index.html`, served by `npm run diagnostic` at `http://localhost:8093/diagnostic/index.html`.

- The canvas uses the original's map coordinates.
- Controls: level select, start/pause, step, restart.
- Display: point and link ids, and a tick counter.
- Native trace overlay, matched by tick, and trace export.
- Plain HTML and modules: no framework, CDN or backend.

Driven in Chromium, it reproduced the strict trace of map-05 line for line (1025 lines). It is not linked from the
arcade.

## Risks

- **Feel versus numbers.** Players of the release build saw `-ffast-math` arithmetic. Rolling and rope-heavy levels
  diverge visibly over seconds (roll.map up to 517 units in 8 s). This is chaos, not error, but scripted
  playthroughs of the original will not replay identically in the port.
- **Windows behaviour unverified.** The i386 x87 build and msvcrt's generator would give yet another set of numbers.
- **Performance.** Up to 3.8 ms per physics step on the test machine (supermassive.map), with 2 steps per frame.
  Phones and large scribbles are unmeasured.
- **Degenerate strokes.** NaN behaviour is float-mode dependent. The port follows strict IEEE: the object is removed.
- **`paper.png` licence** rests on inference.
- **Environment.** During this work the C: drive filled up (Dropbox growing next to the 1.4 GB of traces). Regenerable
  traces were deleted (`traces/` now holds only `native-original` and `native-strict-instr`). Re-running the full
  comparison needs about 1.5 GB free.

## Files created or modified

- **Created:** the whole `caph/` folder (untracked in git):
  - `public/`, `reference/`, `docs/m1/`, `tools/`, `scenarios/`, `test/`, `diagnostic/`, `evidence/`, `specs/`,
    `scripts/serve.mjs`;
  - `README.md`, `PROVENANCE.md`, `THIRD_PARTY_NOTICES.md`, `SOFTWARE_ARCHAEOLOGY.md`, `CHANGELOG.md`, `LICENSE`;
  - `package.json`, `package-lock.json`, `eslint.config.mjs`, `.gitignore`, `.gitattributes`.
- **Modified outside `caph/`:** the root `.claude/launch.json`, which gained a `caph-diagnostic` entry. It is ignored
  by git and is local preview configuration.
- **Not modified:** the root `index.html`, root `README.md`, and every other game. Caph is not in the catalog.
- **Not committed (ignored):** `traces/`, `reference/local/`, `evidence/game/local/`, `node_modules/`.

## Reproduction

From `caph/`:

```sh
npm install
npm test
npm run lint
npm run diagnostic                                   # http://localhost:8093/diagnostic/index.html
node tools/level-inventory.mjs                       # rewrites docs/m1/LEVEL-INVENTORY.csv
node tools/license-inventory.mjs                     # rewrites docs/m1/LICENSE-INVENTORY.csv
```

Native oracle (WSL with Debian, or Linux; about 1.5 GB of disk for traces):

```sh
wsl -d Debian -- bash tools/oracle/build-deps.sh     # once
wsl -d Debian -- bash tools/oracle/build.sh
node tools/oracle.mjs native strict-instr
node tools/oracle.mjs native original
node tools/oracle.mjs native strict
node tools/oracle.mjs native original-instr
node tools/oracle.mjs native original-o2
node tools/oracle.mjs compare                        # writes evidence/parity-report.json
node tools/oracle.mjs fixtures                       # rewrites test/fixtures/parity/
```

When you call the shell scripts from Windows, give `wsl` their `/mnt/c/...` path. Game runs and the float flag study:
[`ORIGINAL-BUILD-REPORT.md`](ORIGINAL-BUILD-REPORT.md), section "Reproduce".

## Recommended M2 scope

[`M2-ROADMAP.md`](M2-ROADMAP.md):

- the owner's decisions above, plus the RNG choice;
- translate `caph.c`'s loop and input, with parity against recorded input runs of the original;
- a Canvas renderer from `draw.c`, compared pixel by pixel with the original's screenshots;
- pointer and touch input;
- performance on phones;
- then the collection's requirements: `dev`/`build`/`start`, GoatCounter, "Play here", the catalog tile and
  `STORY.md`.
