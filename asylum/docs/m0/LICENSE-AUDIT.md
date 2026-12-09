# Asylum: licence audit (M0)

Scope: what Libre Arcade may redistribute and build on, item by item. The rule followed throughout: a permission covers
exactly what its statement covers, verified in the material itself. Nothing is extended by analogy (assignment
constraint: "Do not automatically extend the licensing clearance to unused historical material, RISC OS system modules,
commercial packaging, third-party tools or subsequent forks").

## 1. Findings reproduced independently

| Claim in the assignment | Reproduced? | Evidence |
|---|---|---|
| `AsylumSrc/ReadMe` places the content in the public domain | Yes | Final line of the 444-byte ReadMe in archive A: "All content placed in the Public Domain by Andy Southgate 2002." The statement is the author's own, in the archive he assembled. |
| SDL Asylum 0.3.2 is GPL-3.0-or-later | Yes, for 11 of 14 source files | `COPYING` is the GPL v3 text (674 lines). 11 `.c` files and `asylum.h` carry "Copyright Hugh Robinson 2006-2008" (vdu.c: 2006-2009) and the "either version 3 of the License, or (at your option) any later version" clause, read in each file. `asylum_haiku.c`, `asylum_win.c` and `asylum_os.h` have **no header**: they fall under `COPYING` and README's "distributed under GPL version 3", with no "or later" statement, so they are GPL-3.0-only by the collection's own rule. None of the three is needed (Haiku and Windows platform glue). |
| 75 of 75 SDL data files are byte-identical to the source archive | Yes, 75/75 | `docs/m0/ASSET-PROVENANCE.csv`, made by `tools/m0/asset-provenance.mjs` from SHA-256 of every member. By category: 21/21 samples, 19/19 graphics and resources, 27/27 maps, 8/8 tunes. |

## 2. What the public-domain declaration covers

**Covered (cleared).** Everything inside archive A, because the declaration is in A and says "All content". This
includes D2 (the engine source), every asset the restoration needs, the level editor, and the Asylum II material.

**Covered but excluded by choice.** Clearance is not the same as a reason to ship. Excluded from anything Libre
Arcade publishes beyond the frozen archive itself:

- `Asylum/BoxArt` (commercial packaging): cleared by the text, but packaging is called out by the assignment; not
  needed; not extracted, not displayed.
- `Asylum/Protect`, `Asylum/Asylum/KeyMaker` (copy protection, disc-track images): not needed.
- `Modules/Blitz`, `BodgeMusic`, `FastSpr`, `Stasis`, `VsyncPatrol` (RISC OS relocatable modules): present
  byte-identically in A, but A does not say who wrote each one. The browser version replaces them with JavaScript
  written from their observed behaviour and the SDL port's C equivalents, so they need not be shipped.
- AsylumII `Graphics/Daleks/*`: sprite files named after a BBC-owned trademark. Cleared as content, but a trademark
  problem is separate from copyright. Not to be used. See `ASYLUM-II-PRELIMINARY-AUDIT.md`.

**Public domain is not CC0.** The assets keep the label "public domain (Andy Southgate, 2002)". This M0 never
re-labels them CC0 or any other licence, and the restored game must not either.

**Jurisdiction note.** A public-domain dedication has unclear effect in some jurisdictions (no statutory mechanism to
abandon copyright). The declaration has no fallback licence. Recorded as a residual risk, not a blocker: the same
assets have been packaged by Linux distributions under this statement since at least 2007 (Git commit `5101b23`,
2007-10-20, credits a "Sound fix from Fedora rpm"; Debian ships an `asylum` package, whose copyright file was not
fetched in M0).

## 3. What it does not cover

| Item | Why not covered | Status |
|---|---|---|
| 2.02's Psyche `cell2,3,4,5,8` and `alllevs` Id `cell2,8` (2006) | Made after the 2002 declaration; author unknown | **Not cleared.** Kept local only. Not used. |
| 2.02 `Modules/FastSpr` (2002-12-14), 2.02 `!Asylum` | Not in A; changed after 2002-12-04 | Not cleared; not needed. |
| 2.01/2.02 files absent from A (`!Asylum` loader, `!Run`, `Code/!RunImage2`, `Code/!RunImage3`, `Code/Patch`, `Templates`, `HighScores`) | Not in A. The download page says 2.01 was "patched by Jeffrey Lee" (StrongARM and mode-13 fixes) and 2.02 has a FastSpr "recompiled from the GameSuite sources", so these are most likely his 2002 changes; no licence is stated for them | Not cleared; not needed (RISC OS launch glue and platform fixes). |
| Archives C and D as whole files | Contain the items above | Keep outside any published reference folder (`.gitignore`). Their hashes and listings are committed. |
| SDL port 0.3.2 (B) | GPL-3.0-or-later (11 files) / GPL-3.0 (3 files) | Redistributable under its own terms; the tarball, including the prebuilt i386 binary, is shipped with its own source in the same archive. |
| M-HT and GMH forks | Each is GPL v3 by inheritance; their own changes carry their own copyright | Only consulted for comparison. Not vendored, not copied. Clones live outside the repository. |
| RISC OS ROMs and emulators | Not supplied; RISC OS 3.x ROMs are not freely licensed | Not used. |
| Oracle build dependencies (SDL 1.2.14, SDL_mixer 1.2.8, Debian GL headers) | Third-party tools | Fetched by script to a cache outside the repository; never committed. LGPL-2.1 / Debian package licences, listed in `THIRD_PARTY_NOTICES.md`. |

## 4. Licence for what Libre Arcade writes

- The future browser engine (M1 onward) is a new transcription of D2, the public-domain original, made in this
  collection: GPL-3.0-or-later like the collection's own code, with the original assets kept public domain and
  labelled so.
- The engine must not be a translation of the SDL C code, because that would make it a derivative of Hugh Robinson's
  GPL work. GPL-3.0-or-later is compatible with that, so this is not a licence blocker. It is an authenticity rule:
  where SDL and D2 differ, D2 is the original. When SDL is used to understand D2 (for example its C names for D2
  labels), `specs/port-map.md` will say so and credit it.
- The M0 tools in `tools/m0/` are GPL-3.0-or-later (SPDX headers in each file). `tools/m0/bmp-to-png.mjs` is copied
  unchanged from `caph/tools/` of this collection.

## 5. Redistribution verdict

| Material | Verdict |
|---|---|
| Archive A, whole | Redistributable (public domain). Commit as frozen reference. |
| Archive B, whole | Redistributable (GPL v3, source included). Commit as frozen reference. |
| Archives C, D | **Not** redistributable as wholes. Local only. |
| The 75 assets the game needs | Redistributable (public domain via A; byte-identical copies) |
| The 2006 cells | Not redistributable until their author and terms are known |
