# Provenance

## What this is

*Asylum* is a platform shooter by Andy Southgate for the Acorn Archimedes, finished in January 1995 (the shipped
game files are stamped 1995-01-30). It was written in BBC BASIC V with inline ARM assembler. In December 2002 the author
put an archive of his sources and files in the public domain, and fan sites have distributed it since.

This folder is a **port** (the collection's first kind): the original source is kept under `reference/`, and the
JavaScript is a transcription of it, checked against the shipped game running on an ARM2 interpreter. It is a port
and not a restoration because the original code cannot run in a browser, and the platform modules it calls (Blitz,
FastSpr, Stasis, BodgeMusic, VsyncPatrol) are re-created from their observed behaviour, never ported
(`specs/port-map.md`, rule 7).

## The original, and how it was verified

| Thing | Where it comes from | Evidence |
|---|---|---|
| `reference/original-source/asylumsrc.zip` | the author's source archive, generated 4 December 2002, from the fan site `asylum.acornarcade.com` | 2,387,009 bytes, SHA-256 `80cad5b99bf9037e68b73e4bec7954b0e2a4fb62d8ebc3b25977e313ee86668d`; downloaded again on 2026-12-08 and found byte-identical to the file the site serves |
| Its licence | `AsylumSrc/ReadMe`, last line: "All content placed in the Public Domain by Andy Southgate 2002." | read in the archive itself (`docs/m0/LICENSE-AUDIT.md`) |
| `reference/sdl-0.3.2/` | SDL Asylum 0.3.2, Hugh Robinson's C port (2006-2009), GPL-3.0-or-later | 462,671 bytes, SHA-256 `94c5bc7de89f185cbc0ac7a4add21e890ca9680a6d01c21841aae69c4b9e724f`; "version 3 ... or (at your option) any later version" read in the file headers |
| `public/data/` | 73 game files copied byte for byte from archive A, with `manifest.json` | `test/assets.test.mjs` checks every file against the archive member and the manifest hash |
| `LICENSE` | the GPL v3 text, for the port's own code | the collection's usual file |

Kept locally and **not committed** (`.gitignore`): the two Acorn distributions, Asylum 2.01 and 2.02. Their hashes and
listings are committed (`docs/m0/SOURCE-MANIFEST.json`, `evidence/m0/archive-listings/`). They hold files the 2002
declaration does not cover (launch glue; in 2.02 also five Psyche levels made in 2006 by an unknown author). The port
uses none of them.

Every URL, size, date and hash is in [`docs/m0/SOURCE-MANIFEST.json`](docs/m0/SOURCE-MANIFEST.json); the full account,
with the inconsistencies that were found and left unresolved, is
[`docs/m0/HISTORICAL-PROVENANCE.md`](docs/m0/HISTORICAL-PROVENANCE.md).

## What is new here

| Thing | What it is | How it is checked |
|---|---|---|
| `public/src/engine/*` | a transcription of D2, the BASIC and ARM engine source, as the shipped 1995 program (D2 with its three later edits undone: it assembles byte for byte to the shipped game code, `evidence/m1/d2-vs-gamecode/`, `tools/m1/d2-asm.mjs`) | a BBC BASIC V and ARM2 assembler written for the purpose (M1), then an ARM2 interpreter running the shipped game code as the oracle (M2b); rendering, player, world and zone flow compared routine by routine and frame by frame, with the tools in `tools/m2` to `tools/m5` and the tests in `test/` |
| `public/src/audio.js`, `engine/audio-model.js` | the sound, in Web Audio | **not compared with the original**: the calls to the sound modules are, the sound is a labelled reconstruction (every guessed number is in `TUNING` in `public/src/engine/audio-model.js`) |
| `public/src/engine/i18n.js` and the Italian text | a translation of the game's own text | made for this port, not the author's, not reviewed by a native speaker |
| `public/index.html`, `public/src/main.js` | the page: keyboard, storage in the browser, English and Italian | played in the browser; the flow behind it replays against the original (`tools/m5/flow-fixture.mjs`) |

## What is not here

- The original's two sound modules (Stasis, BodgeMusic) and the other RISC OS modules: not run, ported or shipped.
- The 2006 Psyche cells, the 2.01 and 2.02 launcher files, the box art, the copy protection, Asylum II: outside the
  clearance or not needed (`docs/m0/LICENSE-AUDIT.md`).
- A RISC OS ROM or emulator: none was used.
