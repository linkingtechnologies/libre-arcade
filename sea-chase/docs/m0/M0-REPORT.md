# Sea Chase: M0 archaeological report

Ed Fries ("Eddy Fries"), Atari 8-bit, published by Romox in 1983. Studied on 2026-12-28 from
[savetz/edfries-seachase](https://github.com/savetz/edfries-seachase) at commit `1138143`.
Companion files: [game analysis](GAME-ANALYSIS.md), [prototype and cartridge](PROTOTYPE-COMPARISON.md),
[provenance and rights](PROVENANCE-AND-RIGHTS.md), [manifest with hashes](SOURCE-MANIFEST.json).

## Verdict

**Go for M1.** The disk carries everything needed to rebuild the program's code and graphics, the sources
rebuild the objects on the same disk byte for byte, and the result is what Romox's cartridge contains. The
code is released under MIT. Before a public release, decide what to do with the Romox material on the title
screen, the title tune and the Atari ROM font.

## What is established, and how well

| Finding | Evidence |
|---|---|
| The sources on the disk are those in the public text export | **exact**: 2306 lines detokenized, 0 differences (spacing ignored) |
| `DSPSEA`, `TITLE`, `DATSEA` rebuild their objects | **exact**: 4270, 702 and 328 bytes identical |
| The text export alone cannot build the game | **exact**: it lacks `DATSEA.SRC` (game tiles) and `SETSEA.CHR` (title font) |
| The sources are those of the shipped cartridge | **exact**: all 5,812 bytes the disk defines are identical in the cartridge dump |
| The prototype is an earlier state of the same program | **exact** bytes and disassembly: dated 1982 on screen, with two of its source lines recovered |
| Game rules in [GAME-ANALYSIS.md](GAME-ANALYSIS.md) | **source reading** (level 3 of the `AGENTS.md` hierarchy): the game was not run at M0; see [M1](../m1/M1-REPORT.md) |

`node tools/m0/analyze.mjs <clone>` repeats the checks on the disk, and with `--cart` and `--proto` those on
the dumps. The assembler in it covers only what these
sources use and is not a general MAC/65 replacement.

## Versions

| State | Where it is | Held here | What is known |
|---|---|---|---|
| Prototype, 1982 | [AtariMania entry](https://atarimania.com/games/atari-400-800-xl-xe-games-sea-chase-34589), XEX | hashed | the game without attract mode, music, difficulty, time limit or interludes |
| Romox cartridge, 1983 | [AtariMania entry](http://www.atarimania.com/game-atari-400-800-xl-xe-sea-chase_4558.html), CAR | hashed | equals the disk build |
| Source disk, 14 April 1983 | `Source/seachase.xfd` | hashed | cartridge configuration: code at `$A000`, `$AE00`, `$B900` |
| Test build settings, on the same disk | `DSPSEA.BAK`, `TITLE.BAK` | hashed | RAM addresses `$4000`, `$5900`, the prototype's layout; five lines differ in `DSPSEA`, three in `TITLE` |
| Older tile data, on the same disk | `DATSEA.BAK` | hashed | another assembler's syntax (`ORG`, `DB`), 192 bytes against 328 |

The differences between the two programs are listed in [PROTOTYPE-COMPARISON.md](PROTOTYPE-COMPARISON.md).

One difference inside the disk is behavioural: the older `TITLE.BAK` starts the attract mode with
`DEMO = 15`, the later source with `DEMO = 5`. `DEMO` is added to the index of an 11-entry probability
table, so the older value read past its end.

## Completeness

**Present.** All seven source files, with every include resolved, the title font, the assembled objects, and the
tools used (MAC/65, BUG/65, the DOS, small utilities).

**Missing.**

- The cartridge header and vectors (`$BFFA`-`$BFFF`). The disk defines 5,812 of the 8,192 bytes of the
  cartridge window; the rest is `$A9F1`-`$A9FF`, `$AB48`-`$ABFF`, `$B4BD`-`$B8FF` and `$BBBE`-`$BFFF`.
- Any build script. `DATSEA` is assembled for `$4A00` and `SETSEA.OBJ` sits at `$4C00`, while the game
  copies four pages from `$AA00`. That both are moved there for the cartridge is inferred from `CHSETMOVE`.
- The manual, box and label. The prototype and cartridge exist only as third-party dumps, kept outside.
- The Atari OS and its character set, which the program calls and displays.

**Disk anomalies.** An unclosed second `DSPSEA.OBJ` entry (slot 16). A free-sector count of 65427 where the
bitmap says 22. No deleted files. Some partially filled sectors keep remnants of earlier buffers (older
`DB` tile lines, fragments of the messages and of the player); nothing that reads as a different version of
the game was seen in those sampled.

## Is it worth preserving the different versions?

Yes, and cheaply: the states are a few tens of kilobytes.

- **Prototype against release** is the valuable pair. It isolates what was added to turn a playable game
  into a product: stakes (time limit, extra life, high score), presentation (music, attract mode, result
  screens) and replay (difficulty, level number).
- **The prototype's memory leftovers** hold source lines that exist nowhere else found.
- **The cartridge** is what ties the disk to what people bought. The comparison has now been made.
- **The backups on the disk** are already a small history: a RAM test configuration, an earlier tool for
  the graphics, a changed attract-mode value.
- The disk also documents the working method: OSS DOS and MAC/65, with an include per subsystem.

Preserve each by hash and provenance. Only the MIT material should enter the collection; the dumps and the
disk image (which holds third-party tools) should stay referenced, not copied. The release is the version to
port; the prototype is a subject for the game's history page rather than a second mode.

## Proposed next steps (M1)

1. Build the oracle: run the rebuilt image in a 6502 machine with ANTIC, GTIA collision and POKEY stubs, or
   drive an emulator with a free replacement OS. Confirm the timer behaviour and the collision rules.
2. Port to JavaScript against that oracle, with a replacement font for the ROM characters.

## Open points

- Fries's own words on the licence were not found (see [rights](PROVENANCE-AND-RIGHTS.md)).
- The AtariAge thread about the release refused automated reading (HTTP 403) and was not read.
- The US Copyright Office search answered HTTP 503, so no registration was checked.
- The title tune is not identified. [title-theme.wav](../../evidence/m0/title-theme.wav) renders it.
- AtariAge also lists a Romox "Sea Chase" for the Atari 2600; it was not examined.
