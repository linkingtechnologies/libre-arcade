# Asylum: historical provenance (M0)

Every statement below is tied to a file and a hash. Where the evidence disagrees with itself, both readings are kept
and marked **unresolved**; nothing here is settled by assumption. Dates come from RISC OS load/exec stamps inside the
archives (decoded by `tools/m0/archive-manifest.mjs`, raw listings in `evidence/m0/archive-listings/`); a date shown as
"undated" means the file carries no RISC OS stamp at all, not that it is recent.

## 1. What was recovered

| # | Archive | Bytes | SHA-256 | Where it sits now |
|---|---|---|---|---|
| A | `asylumsrc.zip` (the author's source archive) | 2,387,009 | `80cad5b99bf9037e68b73e4bec7954b0e2a4fb62d8ebc3b25977e313ee86668d` | `reference/original-source/` |
| B | `asylum-0.3.2.tar.gz` (SDL Asylum, Hugh Robinson's C port) | 462,671 | `94c5bc7de89f185cbc0ac7a4add21e890ca9680a6d01c21841aae69c4b9e724f` | `reference/sdl-0.3.2/` |
| C | `Asylum 2.01 (2002)(Andy Southgate).zip` | 375,453 | `5494eac15c5019f767be79ed3b69d317a3d45627fb66fe7d8fdfe7ff91f3f97d` | `reference/original-acorn-2.01/` (local only) |
| D | `Asylum 2.02 (2002)(Andy Southgate).zip` | 383,731 | `cdd6b305e8e7369e10ddf87963ae0e7278954ee900722e09136cbb41fc485046` | `reference/original-acorn-2.02/` (local only) |
| D1 | `alllevs`, a zip inside D (no extension, RISC OS type &DDC) | 12,854 | `1d681570a0566262c1b2686e986917ccb12b470a07796632f366e37c3b96b779` | inside D |

The SHA-256 values were computed in this session from the files as supplied and match the values in the M0.10
assignment. The four archives were copied into `reference/` unchanged and are never extracted in place: every tool
extracts into a scratch directory.

**Missing from the hand-over.** The assignment refers to earlier audit material (CSVs, reports). None of it was in the
working tree or in the user's Downloads folder (only an unrelated Caph audit zip was there), so every figure in this
M0 was recomputed from the four archives. Where the assignment states a fact, this M0 reproduced it independently or
says that it could not.

**Acquisition.** The owner states that the archives were downloaded from the fan site's download page,
`http://asylum.acornarcade.com/a_download.php` (site online since 2002-12-11, maintained by John Hoare and Jeffrey
Lee). C and D now carry catalogue-style names ("(2002)(Andy Southgate)"), not the site's file names (`asy201.zip`,
`asy202.zip`). On 2026-12-08 the site's pages were read over plain HTTP (HTTPS refused the connection). The headers of its files
were requested and, with the owner's approval, `asylumsrc.zip` and `asy201.zip` were downloaded into a scratch folder
(outside the repository) and hashed:

| Archive | Site file | `Content-Length` on the site | Supplied file | Match |
|---|---|---|---|---|
| A | `files/asylumsrc.zip` (page `a_source.php`: "With thanks to Andy Southgate for digging it out for us, and Michael Drake for converting it to zip format"; also offered as `asylumsrc.pkd`, PackDir) | 2,387,009 | 2,387,009 | **byte-identical** (SHA-256 `80cad5b9…6668d`) |
| C | `files/asy201.zip` | 375,453 | 375,453 | **byte-identical** (SHA-256 `5494eac1…3f97d`) |
| D | `files/asy202.zip` | 375,437 | **383,731** | **different** |
| B | not hosted there; the site links SDL Asylum to its SourceForge project | - | - | origin not confirmed |

All the site's files carry `Last-Modified: 27 Sep 2004`, the day the site was restored from the Internet Archive after
an attack (`updates.php`). A and C are therefore proven to be the files the site serves; `asy202.zip` was not
downloaded, since its size already shows it differs from D.

**Unresolved inconsistency 5.** D is not the file the site serves today: it is 8,294 bytes larger, and it contains
material dated 2006 and 2008 (section 4), while the site's `asy202.zip` has been unchanged since 2004. D therefore came
from somewhere else, or from an earlier or later state of the site than the one served now. Its origin is unknown.

## 2. The source archive (A)

599 members. Top-level `AsylumSrc/ReadMe` (444 bytes) is the author's covering note: it says the archive was
"generated 4th December 2002", names D2 as the main source, calls Asylum II "a project which didn't get very far", and
ends "All content placed in the Public Domain by Andy Southgate 2002." It gives two contact e-mail addresses (not
reproduced here).

**Unresolved inconsistency 1.** The ReadMe's own RISC OS stamp decodes to **1998-12-04 18:43:34**, four years before
the date its text gives. Same day and month, different year. Possible readings: a wrong clock on the machine that wrote
it, or a file first written in 1998 and edited in 2002 without a new stamp. Neither is provable from the archive.

| Tree | Files | Bytes | RISC OS dates | What it is (evidence) |
|---|---|---|---|---|
| `Asylum/Asylum` | 68 | 817,715 | 1989-11-14 .. 1995-09-19 (4 undated) | the "latest compressed version" disc (its `ReadMe`, 1995-01-13); `Sources/D2` (BBC BASIC V with inline ARM assembler, 1995-07-03) and `Sources/BasText` (a text listing of D2, 1995-09-19) |
| `Asylum/HamAsylum` | 113 | 557,669 | .. 1995-01-30 | the shipped game files, Hmr-compressed; byte-identical to C's game data (section 4) |
| `Asylum/HamDemo`, `Asylum/NewDemo` | 66, 64 | | .. 1995-01-31 | demo builds |
| `Asylum/Maker` | 11 | 297,240 | 1993-11-21 .. 1994-09-07 | level editor (`Mk1`, `Mk2`, BASIC) and editor sprites |
| `Asylum/Psyche` | 61 | 675,987 | 1988-08-24 .. 1994-10-12 | artwork sources |
| `Asylum/C_Source` | 14 | 45,020 | 1992-11-07 .. 1994-06-13 | a small C desktop launcher (`c/!Asylum`, 3,019 bytes) and a compile helper; **not** a C version of the game |
| `Asylum/Protect` + `Asylum/Asylum/KeyMaker` | 4 + 6 | | 1994-04-23 .. 1994-04-25 | copy-protection tooling and disc-track images |
| `Asylum/BoxArt` | 3 | 429,224 | 1994-04-23 .. 1995-01-28 | commercial packaging artwork (`Front`, two screenshots) |
| `Asylum/Graphics` | 8 | 30,821 | 1992-09-21 | early graphics demo code |
| `AsylumII/*` | 96 | 1,767,200 | 1989-11-14 .. 2002-12-05 | see `ASYLUM-II-PRELIMINARY-AUDIT.md` |

D2 was detokenised with `tools/m0/bbc-detokenize.mjs`: 12,091 lines, identical (ignoring trailing spaces) to BasText.
D2 therefore is the newest surviving engine source, and BasText is a later plain-text export of the same program.

**Unresolved inconsistency 2.** `Asylum/Asylum/!Asylum/Code/GameCode` (45,756 bytes) has no RISC OS stamp, a zip date
of 2002-12-05 (a day after the ReadMe's date), and is not ARM code: only 4.5% of its words carry the ARM "always"
condition (real ARM code here runs at about 69%), and it contains text from an unrelated 1994 Amnesia scroll-text demo.
The same holds for the `GameCode` files in `NewDemo` and `AsylumII`. They look damaged or substituted when the archive
was assembled in 2002. The working object code survives elsewhere: `HamAsylum/.../GAMECODE` (Hmr-compressed, 1995-01-30)
decodes to 45,756 bytes of ARM code containing "Game exited cleanly" and "StasisTune", and is byte-identical to the
`Code/GameCode` of C (2.01). Same length as the damaged copy, different bytes.

**Inference (not proven).** D2 (1995-07-03) is newer than the shipped GameCode (1995-01-30). Whether D2 assembles to
exactly the shipped GameCode was not tested: no RISC OS BASIC/assembler was run in M0 (section 6). Small differences
between D2 and the binary that 2.01 runs are therefore possible.

## 3. SDL Asylum 0.3.2 (B)

96 members: 14 C sources and headers, `COPYING` (GPL v3 text, 674 lines), `README`, `Instruct`, a `Makefile`, the 75
data files, and a prebuilt i386 ELF `asylum` (with debug info, built for Linux 2.6.18). `README` names Hugh Robinson's
port, says Asylum "was written by Andy Southgate in 1994 for the Acorn Archimedes and is now public domain", and links
`http://sdl-asylum.sourceforge.net/`.

Lineage, checked against the two public Git histories cloned in this session:

- M-HT's repository (HEAD `5bacb53`, 2024-03-28, 41 commits) carries Hugh Robinson's history from `e77002c`
  (2007-07-08, "Initial import") to `f7b59d1` (2009-08-03). The tree at `f7b59d1` equals tarball B file for file,
  apart from the prebuilt binary, which is not in Git.
- GMH's repository (HEAD `8f8108c`, 2025-02-25, 27 commits) starts with `d0f52a7` (2022-11-02, "Initial import"),
  whose tree also equals B's sources.

So B is the 2009 final state of the original SDL port, and both living forks branch from it.

## 4. The Acorn releases (C and D)

| | 2.01 (C) | 2.02 (D) |
|---|---|---|
| Members | 125 (prefix `AsyNu/`) | 125 (no prefix) |
| Files byte-identical to a member of A | 103 of 112 | 97 of 113 |
| Not in A | `!Asylum` (36,636 B), `!Run`, `Code/!RunImage2`, `Code/!RunImage3`, `Code/Patch` (124 B ARM, undated), `Templates`, 3 × `HighScores` | the same 9, plus `Modules/FastSpr` (8,192 B, 2002-12-14), Psyche `Neurons/cell2,3,4,5,8` (2006), and `alllevs` (2008) |
| `Text/Instruct` | announces "Version 2.00" (compressed game, RISC PC support, mode 49) | same file |

2.02 against 2.01, member by member:

- `!Asylum`: same size, different bytes, restamped 2002-12-14.
- `Modules/FastSpr`: 8,232 → 8,192 bytes, 2002-12-14.
- Psyche `Neurons/cell2,3,4,5,8`: replaced by uncompressed boards stamped 2006-02-25 .. 2006-03-12.
- New `alllevs` (stamped 2008-01-29) holds the same five Psyche cells (byte-identical to the installed ones) plus
  Id `cell2` and `cell8` (2006), which 2.02 does **not** install.

**What the 2006 cells are** (decoded by `tools/m0/content-inventory.mjs`, rows in `LEVEL-INVENTORY.csv`): new level
designs, not corrections. Every one has different dimensions from the 1994 cell it replaces (for example Psyche cell3
96×96 → 100×100, cell2 96×96 → 40×40, Id cell8 96×96 → 60×60), different contents, no Hmr compression, and a board
header that spells the zone name ("Psyche", "Id") where the 1994 boards hold left-over memory. Their author is not
named anywhere in D. They post-date the 2002 public-domain declaration.

**What the download page says** (`a_download.php`, last modified 2007-07-09; secondary evidence, written by the
site's maintainers, not by the author):

- **1.00**: "the original 2 floppy disc version", dated 22 Nov 1993 (`asy100.zip`, 483,569 bytes on the server).
- **2.00**: "gleaned from the Kosovo charity CD", date unknown. It added mode 49, RISC PC compatibility, Hammer
  compression and all levels inside the application. The info window wrongly says 1.00, and the file names are
  upper case because it was taken unarchived from a CD.
- **2.01**: "patched by Jeffrey Lee", 30 Nov 2002. It fixes a StrongARM background glitch caused by self-modifying
  code, makes the mode-13 option work, restores file-name case, and corrects the version number in the info window,
  which gains a note that the game "is now freeware" and was bug-fixed by Jeffrey Lee.
- **2.02**: 14 Dec 2002. It fixes the crash at the high-score table / end of level: "caused by Asylum trying to draw
  from a nonexistent sprite pool - it was fixed by a recompilation of FastSpr from the GameSuite sources".

This accounts for most of C and D's files that are not in A: the 2.01 launcher files and the untyped 124-byte
`Code/Patch` fit Jeffrey Lee's StrongARM and mode-13 fixes, and 2.02's 2002-12-14 `FastSpr` is the recompiled module.
That attribution is an inference from the page's description; the files themselves name no author. The page says
nothing about 2006 levels or `alllevs`.

**Unresolved inconsistency 3.** D's catalogue name and the site both say 2002, but D contains 2006 and 2008
material, and D is not the size of the site's `asy202.zip` (inconsistency 5). D looks like a 2.02 to which the 2006
cells and `alllevs` were added later, by someone not named anywhere.

**Inconsistency 4, partly explained.** The January 1995 ReadMe in A says the author did not know why the game failed
on a RISC PC; the 2.00 Instruct text in C advertises RISC PC support. The site adds that 2.00 came from the Kosovo
charity CD and that its maintainers had no trouble running the earlier version on a RISC PC. No dated build of 2.00
survives in A, and `asy200.zip` was not downloaded, so the date of 2.00 remains unknown.

## 5. Asylum lineage as far as the evidence goes

```
1992-1993  Graphics demos, C launcher, first resources (A: Asylum/Graphics, C_Source, Resources 1993)
1993-11    Voices, BodgeMusic tunes, levels being built with Maker (A)
1993-11-22 Version 1.00, two floppy discs (site; asy100.zip not examined)
1994-04    "AsylumII" snapshot: D2 of 1994-04-24, VsyncPatrol module (A: AsylumII)          [see Asylum II audit]
1994-04    Copy protection and box art (A: Protect, KeyMaker, BoxArt)
1994-11    Hmr-compressed zone data (A: HamAsylum zone files 1994-11-17)
1995-01-30 Compressed GameCode = what 2.01 runs (A: HamAsylum; C)
1995-07-03 D2, newest engine source (A)
1995-09-19 BasText, text export of D2 (A)
?          Version 2.00 (site: from the Kosovo charity CD, date unknown)
1998-12-04 ReadMe stamp (A)  -- or 2002-12-04 per its text (unresolved)
2002-11-30 Version 2.01, patched by Jeffrey Lee (site; C)
2002-12-04 Source archive, public-domain declaration (A)
2002-12-11 asylum.acornarcade.com online (site)
2002-12-14 Version 2.02: FastSpr recompiled from the GameSuite sources (site; D)
2004-09-27 Site restored from the Internet Archive; every download re-uploaded (server dates)
2006-2009  SDL port by Hugh Robinson (B); final release 0.3.2 2009-08 (Git f7b59d1)
2006-02/03 New Psyche and Id cells, author unknown (D)
2008-01-29 alllevs bundle (D1)
2012-2024  M-HT fork (Pandora, GP2X, SDL2)
2022-2025  GMH fork (SDL2, WebAssembly)
```

## 6. What was not established

- The original publisher and price of the commercial version. A says only that the author "had been selling it for
  a while" (Jan 1995); the site gives the 1.00 date (22 Nov 1993) but no publisher. The owner has no further record.
- Who wrote the 2006 cells, and where D (with them) came from.
- Whether D2 assembles byte-for-byte to the shipped GameCode (needs RISC OS; settled later in M1 by an assembler written for the purpose, `tools/m1/d2-asm.mjs`).
- Who wrote each RISC OS module. The site's GameSuite page lists Amnesia, Blitz, FastSpr and Stasis among the
  "GameSuite modules", with their sources in GameSuite release 3 (`gs3.arc`, 7 Aug 1995), and links an Acorn User
  interview (July 1995) with Andy Southgate about GameSuite's development. That points to Andy Southgate, but no
  per-module statement was read, and the browser game will not use the modules.
- A possible cross-check: Jeffrey Lee's "rough docs" for the FastSpr and Hammer file formats (site page
  `g_docs.php`, written for his `nobrainer` level extractor) were not read in M0. They are a second, independent
  description of two formats in `DATA-FORMAT-SPECIFICATION.md`.
