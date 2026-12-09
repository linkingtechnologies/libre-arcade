# Asylum: third-party notices (M0)

What is in, or used by, the `asylum/` folder at the end of M0, and under which terms. Nothing here has been shipped to
players: M0 builds no game.

## Committed in this folder

| Path | Origin | Terms |
|---|---|---|
| `reference/original-source/asylumsrc.zip` | Andy Southgate's source archive, generated 2002-12-04 | Public domain: "All content placed in the Public Domain by Andy Southgate 2002." (`AsylumSrc/ReadMe` inside the archive). Not CC0. |
| `reference/sdl-0.3.2/asylum-0.3.2.tar.gz` | SDL Asylum 0.3.2, C port by Hugh Robinson (2006-2009), contributions credited in its Git history to Peter De Wachter, James Woodcock, Ian Chapman, Dmitry Marakasov | GPL-3.0-or-later (headers of 11 source files and `asylum.h`); GPL-3.0 for `asylum_haiku.c`, `asylum_win.c`, `asylum_os.h` (no header, see `LICENSE-AUDIT.md`). Data files inside are Andy Southgate's public-domain assets. The full GPL v3 text is `COPYING` inside the tarball and `LICENSE` in this folder. |
| `evidence/m0/sdl-0.3.2/frames/*.png` | Frames rendered by SDL Asylum 0.3.2 from the public-domain assets | Public-domain artwork as rendered; the harness that produced them is GPL-3.0-or-later. |
| `tools/m0/bmp-to-png.mjs` | Copied unchanged from `caph/tools/bmp-to-png.mjs` (this collection) | GPL-3.0-or-later |
| other `tools/m0/*` | Written for this M0 | GPL-3.0-or-later |
| `tools/m2b/*` | Written for M2b (ARM2 oracle) | GPL-3.0-or-later |
| `public/data/**` (M2) | 73 files copied byte for byte from `reference/original-source/asylumsrc.zip` (`HamAsylum` tree; member, size and SHA-256 of each in `public/data/manifest.json`) | Public domain (Andy Southgate, 2002). Not CC0, not relicensed. |
| `public/index.html`, `public/src/**` (M2) | Written for this port; `public/src/engine/d2.js` also holds D2's constants and the 72 `strengthcol` bytes of the public-domain GameCode | GPL-3.0-or-later (the GameCode bytes stay public domain) |
| `scripts/serve.mjs`, `scripts/build.mjs`, `package.json`, `eslint.config.mjs`, `test/*` (M2) | `serve.mjs` from `onoff/`, `build.mjs` from `caph/` (this collection); the rest written for M2 | GPL-3.0-or-later |
| `tools/m2/*` (M2) | Written for M2 | GPL-3.0-or-later |
| `evidence/m2/**` | Comparison results produced by the M2 tools | Produced by the GPL-3.0-or-later M2 tools; counts, names and coordinates only, no game data |
| `evidence/m2b/**` | Traces and frames produced by the M2b oracle from the public-domain game code and assets | Public-domain content as executed and rendered; the tools that produced them are GPL-3.0-or-later. |

## Kept on the local disk only (`.gitignore`), not redistributed

| Path | Why |
|---|---|
| `reference/original-acorn-2.01/` | Contains 9 files not in the public-domain archive (RISC OS launch glue and `Code/Patch`, most likely Jeffrey Lee's 2002 patch, terms not stated) |
| `reference/original-acorn-2.02/` | Additionally contains a FastSpr module recompiled on 2002-12-14 from the GameSuite sources (terms not stated) and 2006 level cells of unknown authorship; not the same file as the site's `asy202.zip` |
| `reference/later-ports/` | Reserved for later-fork snapshots (GPL; not needed in the repository) |

## Used to run the reference build, never committed

Fetched by `tools/m0/oracle/build-deps.sh` into `~/.cache/asylum-oracle` (outside the repository) and pinned by SHA-256:

| Component | Version | Licence |
|---|---|---|
| SDL | 1.2.14 (`5d927e28…eed9b6`) | LGPL-2.1 |
| SDL_mixer | 1.2.8 (`a8222a27…e405e0b6`) | LGPL-2.1 |
| Debian 12 `mesa-common-dev`, `libglu1-mesa-dev`, `libgl-dev`, `libglx-dev`, X11 header packages (headers only) | as listed in the script | MIT/SGI-B-2.0 and Debian package terms |
| M-HT fork (`https://github.com/M-HT/asylum`, HEAD `5bacb53`), GMH fork (`https://github.com/GMH-Code/Asylum`, HEAD `8f8108c`) | cloned for reading | GPL-3.0 |

No RISC OS ROM, emulator or RISC OS module was downloaded or used.

## Added in M2b

The M2b oracle (`tools/m2b/`) runs the ARM code of the game and of four modules (`Stasis`, `BodgeMusic`,
`FastSpr`, `Blitz`) read at run time from `reference/original-source/asylumsrc.zip`, the committed public-domain
archive. Nothing is extracted from it into the repository, and the modules stay excluded from anything shipped
(`LICENSE-AUDIT.md`, "Covered but excluded by choice"). The RISC OS calls the game makes are answered by JavaScript
written for M2b. Still no RISC OS ROM, no emulator and no RISC OS system module was downloaded or used.

## Added in M6: the sound

The sound of the page is a reconstruction (`public/src/audio.js`, `public/src/engine/audio-model.js`). It uses the 21 voice files and the 8
tune files of the public-domain archive, as they are in `public/data/`, and none of the original's two sound modules (Stasis,
BodgeMusic): their ARM code is not run, ported or shipped, and the sound the page makes is compared with nothing of theirs.

Where the model follows the SDL port of 2006-2008, it takes its numbers, not its code: the decoding of the 8-bit log scale, the pitch
scales (500 Hz times 2^(pitch/4096) for effects, 4000 Hz times 2^(pitch/12) for music), the slide rates, the beat of 2,756 samples,
the pairing of voices with the two sides. That is `sound.c` of Asylum 0.3.2 (`reference/sdl-0.3.2/`), Copyright Hugh Robinson
2006-2008, whose own header gives the licence as GNU GPL "version 3 of the License, or (at your option) any later version" (a
header comment in the source: evidence of the strongest kind in `AGENTS.md`'s list). The port's code is GPL-3.0-or-later, the same.
Where the model departs from SDL (the loop of a voice follows the Stasis header's repeat offset and length, as the module's own help
text names them, where SDL loops the last `repeat` bytes; the slide limit is honoured; the stereo position is a true pan) it says so in
the comments of `TUNING` in `public/src/engine/audio-model.js`. Voice slot numbers are those of the original loader `!RunImage2` (`StasisLoad 1 ... 26`).

## Added in M5

Nothing third-party. The menus, the prelude, the zone flow, the files layer, the browser storage and the page are written in
JavaScript from the D2 source (public domain, Andy Southgate) and for this port. The FastSpr clip window and clear window are
re-created from the behaviour measured on the shipped module, run by the oracle (`tools/m5/clear-probe.mjs`); the module is not
ported or shipped. The score-file check byte is verified against the HighScores files in the public-domain archive, which stay
there (nothing is extracted into the repository). No new data, ROM, emulator or module was added.

## Added after M5: the Italian text

Nothing third-party. `public/src/engine/i18n.js` holds an Italian translation of the game's messages, written for this port: it is
not Andy Southgate's text, and the English original is untouched. It is released with the port's own code.

## Added in M4

Nothing third-party. The aliens, platforms, bullets, projectiles, collision tables and the object loop are written in
JavaScript from the D2 source (public domain, Andy Southgate); four small tables the source builds with `SIN` and `COS`
(`splittab`, `projsplittab`, `rocketbursttab`, `alspintab`) are taken from the shipped GameCode's bytes (decision D4). The
shipped GameCode and the FastSpr and Blitz modules are still only run by the oracle (`tools/m2b/`, `tools/m4/`) to compare
behaviour. No new data, ROM, emulator or module was added.

## Added in M3

Nothing third-party. The player, the loader and the frame loop are written in JavaScript from the D2 source (public
domain, Andy Southgate); the shipped GameCode and the FastSpr and Blitz modules are still only run by the oracle
(`tools/m2b/`, `tools/m3/`) to compare behaviour. No new data, ROM, emulator or module was added.

## Added in M2

`public/data/` holds the 73 files the shipped game loads, unchanged, from the committed public-domain archive. Nothing
from the local-only Acorn distributions, from SDL's data or from any fork is in it. The FastSpr and Blitz modules' code
is still only run by the oracle (`tools/m2b/`, `tools/m2/`) to compare behaviour; the browser code re-creates their
behaviour and contains none of their code.
