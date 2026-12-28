# Source provenance and authenticity

## Upstream

<https://github.com/savetz/edfries-anteater>, three commits of 2021-03-30, all by Kay
Savetz; head `e50090b6db6bf3b1a67f254b8124a911f86c3fff`.

The README says that the XFD disk image is the canonical source, that it comes from
Ed, and that Savetz exported the `.src` files from it. Savetz's page for ANTIC
interview 409 (published 2021-04-03, interview of 11 March) says Ed sent the source of
five games after the interview.

Hashes of the reference files: `reference/SHA256SUMS`. Disk image:
`ab783987c4beb0c7cee470d8be22e2997d42fa4697d0291acdc4da6b4fbc195d` (92,160 bytes).

## Disk catalogue

A DOS 2 single density disk, 720 sectors.

| File | Bytes | What it is | Upstream export |
|---|---:|---|---|
| `DSPANT.SRC` | 12,195 | main game | `dspant.src` |
| `BL1ANT.SRC`, `BL2ANT.SRC`, `BL3ANT.SRC` | 2,451 / 4,092 / 3,069 | included modules | yes |
| `DATANT.SRC` | 1,318 | playfield charset and display lists | `datant.src` |
| `TITLE.SRC` | 4,131 | title, options, music | `title.src` |
| `DSPANT.OBJ`, `DATANT.OBJ`, `TITLE.OBJ` | 4,345 / 344 / 969 | assembled binaries | no |
| `ANTSET.CHR` | 1,238 | demo input recording and title charset | **no** |
| `BL2ANT.BAK` | 4,063 | earlier revision (13 lines differ) | no |
| `DSPANT.BAK` | 12,195 | equal to `DSPANT.SRC` | no |
| `DOS.SYS`, `MAC65.COM`, `BUG65.COM` | | third-party software | no |
| `KEYBUF.COM`, `STARTUP.EXC` | 131 / 15 | boot helper (loads `KEYBUF.COM`) | no |
| `BL1ANT.OBJ` | 2 | deleted, empty | no |

Sectors 650-657 are free space still holding fragments of older source text.

## Are the sources authentic MAC/65 work?

Evidence, strongest first:

1. **Format.** The `.SRC` files on the disk are in MAC/65's own tokenized SAVE format,
   on a disk that also holds the MAC/65 editor/assembler.
2. **Text.** Detokenizing them gives the exported text line by line: 2,492 of 2,492
   (runs of spaces collapsed). The token table was learnt from these same pairs, so
   this shows a consistent one-to-one mapping; names, numbers and comments are stored
   literally on the disk and so are independently confirmed.
3. **Binaries.** A small assembler written for this audit (`tools/m0/lib/asm.mjs`)
   turns the text into the object files made on the same disk:

   | Object | Bytes | Result |
   |---|---:|---|
   | `TITLE.OBJ` | 951 | identical, source unchanged |
   | `DATANT.OBJ` | 326 | identical, source unchanged |
   | `DSPANT.OBJ` | 4,263 | identical with the edits of `tools/m0/cartridge-edits.json` |

The edits to `DSPANT` are of two kinds:

- **Build configuration** (8 lines): the exported source is set to run from RAM at
  `$4000` with data at `$4xxx/$5xxx`; the object was built for a cartridge at `$A000`
  with data at `$Axxx/$Bxxx`.
- **Three code differences**, reconstructed from the object bytes: a small memory
  clear sits in the start-up code instead of the set-up routine, and the placeholder
  character of the status line is `$02` instead of `$2A`, in the data and in the
  comparison. The text is therefore a slightly **later** or parallel working state
  than the object, not the exact input of that assembly.

What this does not show: who typed the files, or when (DOS 2 stores no dates). The
attribution rests on the upstream statement, on the on-screen credit
`BY EDDY FRIES`, and on the disk being a working development disk with backups and
leftovers.

## Which revision is this?

| | Disk build | Upstream `anteater.jpg` |
|---|---|---|
| Year on the title | 1983 | 1982 |
| Publisher line | `ROMOX INC` | `ROMOX INC.` |
| Level line on the title | yes, SELECT/OPTION choose 0-9 | no |

A 2015 Atari Compendium interview with Ed Fries has the interviewer state that a level
choice, mentioned in a press release, is absent from the released version, and quote
Romox's Tim McGuinness on a revised edition; Fries did not remember one and guessed it
was made without him. The level choice is nevertheless in the source on his disk.
Reading: the disk is very probably a later revision. This is an inference, not proven.

The brief gave 1983 as the publication year. The disk supports 1983 for this revision;
the screenshot points to 1982 for another one.

## The rebuilt cartridge

`DSPANT.OBJ` + `DATANT.OBJ` + `TITLE.OBJ` + `ANTSET.CHR` (saved from `$5B30`, placed at
`$BB30`) give 8K at `$A000-$BFFF`: 6,772 bytes covered, no overlap, run address
`$B700`, option byte `$04`, init `$BFF9`. SHA-256 in `evidence/m0/verify.log`. It is
not kept in the repository.
