# Asylum: data format specification (M0)

All formats are little-endian (ARM2/ARM3). Each section says how sure it is:

- **Validated**: decoded by an M0 tool, and the result checked against an independent copy, or a size or structure
  that must come out exactly.
- **Transcribed**: read from a decoder that exists in source (SDL 0.3.2 C, or D2), decoded by an M0 tool without error,
  but not checked against an independent reference.
- **Partial**: only some fields understood.

Tools: `tools/m0/hammer.mjs` (Hmr), `tools/m0/content-inventory.mjs` (everything else). Per-file results:
`evidence/m0/content-inventory.json`, `docs/m0/ASSET-INVENTORY.csv`, `docs/m0/LEVEL-INVENTORY.csv`.

## 1. RISC OS file metadata (in the zip archives)

**Validated.** SparkFS/RISC OS zips carry extra field `0x4341` ("AC"), then "ARC0", then the load, exec and attribute
words. When `load >> 20 == 0xFFF` the file is typed and dated:

- filetype = `(load >> 8) & 0xFFF`;
- time = 40-bit count of centiseconds since 1900-01-01 00:00 UTC, from `load & 0xFF` (top 8 bits) and `exec` (low 32).

Untyped files (load/exec are real addresses, for example `Code/Patch` at &FC6C) carry no date at all. Filetypes seen:
&FFB BASIC, &FFF text, &FFD data, &FF9 sprite, &FFA module, &FF8 absolute, &FEB Obey, &FEC template, &FFE Exec,
&FFC utility, &112 and &113 (Asylum's own sample and FSP sprite types), &DDC archive.

## 2. "Hmr" compression (Blitz_HammerOp)

**Validated.** Used for the shipped (HamAsylum / 2.01) zone files and GameCode. The only surviving decoder is SDL
0.3.2 `file.c swi_blitz_hammerop()`; the Blitz module that did it on RISC OS is machine code only.

Validation: `HamAsylum` `FSPBLOKE` (6,203 bytes) decodes to exactly the uncompressed 1993 `Resources/FSPBloke`
(28,184 bytes, SHA-256 `53424f6d…`); `FSPEXPLO` (7,184 bytes) to exactly `Resources/FSPExplo` (28,796 bytes,
`8c91ae24…`). Both independent copies are in archive A.

```
offset 0  "Hmr"            magic
offset 3  u8   fmt          0 = plain, otherwise word-interleaved (see below)
offset 4  u32  length       decoded length
offset 8  op stream, until op 0xFF
```

| Op byte `c` | Meaning |
|---|---|
| 0x00-0x0F | fill: `n = (c == 15) ? 256 : c + 2` copies of the next byte |
| 0x10-0x1F | literal: copy the next `(c & 15) + 1` bytes |
| 0x20-0x3F | backward copy: next byte `d`; `P = out - 1 - ((c & 3) << 8) - d`; `n = ((c & 0x1C) >> 2) + 2` bytes, reading `P`, `P-1`, `P-2`… |
| 0x40-0x7F | stride copy: next byte `d`; `D = 1 << (((c & 4) ? (c & 6) + 2 : (c & 6)) >> 1)`; `P = out - 1 - ((c & 1) << 8) - d`; `n = ((c & 0x38) >> 3) + 2`; byte `k` is `out[P + floor(k * D / 4)]` |
| 0x80-0xFE | LZ copy: next byte `d`; `P = out - 1 - ((c & 7) << 8) - d`; `n = ((c & 0x78) >> 3) + 2` bytes forward (may overlap) |
| 0xFF | end |

If `fmt != 0`, the decoded stream holds four planes: with `wlen = (length + 3) >> 2`, output byte `i` is
`stream[(i % 4) * wlen + (i >> 2)]`. Op statistics per file are printed by `hammer.mjs`.

## 3. FSP1 sprite banks (`FSPBloke`, `FSPExplo`, `FSPChars`, zone `FSPAliens`, `FSPBlocks`)

**Transcribed** (SDL `vdu.c` sprite set-up); header and sizes decode without error for all 9 banks.

```
word 0   "FSP1"
word 3   n = number of sprite slots
word 4+i byte offset of sprite i (0 or out of range = empty slot)
sprite:  u8 w, u8 h, u8 xcen, u8 ycen, then (2 + h) words skipped by the SDL loader,
         then pixel words: bits 0-7 = palette index, bits 8-27 = y * 320 + x (screen-relative plot offset)
```

Pixels not listed are transparent; the format is a pre-compiled plot list for the mode-13 320-pixel screen.

| Bank | Slots | Empty | Sizes |
|---|---|---|---|
| Resources/FSPBloke (player) | 77 | 4 | 25 sizes, from 1×1 up to 32×11 and 23×31 |
| Resources/FSPExplo | 32 | 0 | 6×6 to 36×36 |
| Resources/FSPChars (font) | 48 | 0 | 12×14, 14×14 glyphs; one 80×32 |
| Ego/FSPAliens | 12 | 0 | 24×32, 20×20, 18×18, 24×16 |
| Psyche/FSPAliens, Id/FSPAliens | 19 | 0 | adds 24×24 |
| Ego/Psyche/Id FSPBlocks | 254 / 254 / 201 | 87 / 86 / 38 | mostly 16×16 tiles |

**Partial.** The 2 + h skipped words (probably per-row clipping data) are not used by SDL, and M0 did not decode
them. The renderer of M2 needs only the pixel words.

### Palette

**Transcribed** (`vdu.c init_palette`). VIDC 256-colour mode 13 default palette; for index `i`:

```
rgb = (i & 0x80 ? 0x880000 : 0) | (i & 0x40 ? 0x8800 : 0) | (i & 0x20 ? 0x4400 : 0) | (i & 0x10 ? 0x88 : 0)
    | (i & 0x08 ? 0x440000 : 0) | (i & 0x04 ? 0x44 : 0) | (i & 3) * 0x111111
```

## 4. Full-screen pictures (`GameScreen`, `ChatScreen`)

**Validated** for size. 68-byte header (not interpreted), then byte-RLE to 320 × 256 palette indices:

- control byte `r` with bit 7 set: repeat the next byte `(r & 0x7F) + 2` times;
- otherwise: copy the next `(r & 0x7F) + 1` bytes.

GameScreen decodes to exactly 81,920 pixels, consuming every byte. ChatScreen decodes to **81,921** pixels: its last
run overshoots by one. A decoder must clamp at 81,920; the overshoot is in the original data (byte-identical in A,
dated 1993-07-25), not an M0 error.

## 5. Boards (`Brain`, `Neurons/CellN`, `Resources/Boardfile`)

**Validated** for structure (all 34 boards: header size equals decoded length, except one noted below).

```
offset  0  i32 first   (0 in every board the game loads)
offset  4  i32 width   (tiles)
offset  8  i32 height  (tiles)
offset 12  20 bytes    unused by the game
offset 32  width * height bytes, row-major, one tile class per byte
```

Each tile is 16 × 16 pixels; positions are 8.8 fixed point, so tile = `pos >> 12`. Main mazes are 256 × 256; neuron
cells are 32 × 32, 96 × 32, 32 × 96 or 96 × 96 (Ego) and 96 × 96 (Psyche, Id). All 27 shipped boards are
Hmr-compressed.

Header bytes 12-31 of the 1994 boards hold whatever the level editor had in memory: fragments of BASIC and assembler
text ("LSR #2", "hvec]", "dgeMusic_Volume", "soundfillin", "ADR"). The 2006 boards hold the zone name there. The game
never reads these bytes.

`Id/Neurons/Cell7` decodes to 9,249 bytes, one more than its header implies (9,248). The extra byte is ignored by the
game, which reads `width * height` bytes. Recorded, not corrected.

`Resources/Boardfile` (9,248 bytes, 96 × 96, first word not 0) and `Resources/Backfile` are not opened by the SDL code
(only zone paths are used, `asylum.c` lines 501-632). They are editor left-overs. Resources/Backfile is byte-identical
to the decoded Psyche/Backfile.

### Tile classes

**Transcribed** from the named constants at the top of D2 (BASIC lines 80-330) and SDL `maze.c`/`player.c`, which
agree where both define a name:

| Value | Class (D2 name) | | Value | Class (D2 name) |
|---|---|---|---|---|
| 0 | empty | | 96-111 | weapon pickups, type = value - 95 (`weaplowlim`) |
| 15 | bonus-room marker (`starsno`) | | 112 and up | solid for collision (`blim`); 64 for platforms (`platblim`) |
| 16-31 | bonus pickups (`bonuslow`) | | 128-131 | solid (`solidlowlim`) |
| 32-35 | mega-bonus (`megabonuslim`) | | 140-143 | special crumble (`spcrumblelowlim`) |
| 40-47 | neurons, 8 per zone (`neuronlowlim`) | | 152 | extender (`extendno`) |
| 54-55 | gas | | 160-167 | crumbling blocks |
| 54-63 | animated | | 168-175 | crumble supports |
| 56-63 | electricity, vertical from 60 | | 176-190 | moving platforms (`platno`..`plathighlim`; `alplathighlim` 177) |
| 64-79 | bombs: 68 fuel-air (`fuelairno`, 69 also handled), 72-75 atom, 76-79 booby | | 192-199 | teleporters |
| 80-95 | targets: 84 power, 88 nutter | | 200 | neuron shutdown point (`shutdownno`) |
| | | | above 193 | wake-up trigger range (`triggerlim`) |
| | | | 240-253 | alien spawn, alien `value - 239` |
| | | | 255 | player start marker (`markerno`) |

Map counts per class are in `LEVEL-INVENTORY.csv`. They are counts of tiles, not of objects. That CSV's
`solid_112_255_other` column lumps together every value from 112 up that has no column of its own, platforms
(176-190) and special crumble (140-143) included.

**Inconsistency in the original, recorded.** D2 tests the bomb range two ways: `CMP #bombhighlim / BLT` (excludes
79, BASIC line 24650) and `CMP #bombhighlim / BGT` (includes 79, line 41090). SDL changed one C helper to inclusive in
Git `1c08fc8` (2008). Which original site each SDL call corresponds to must be checked in M1.

## 6. Backdrop tiles (`Backfile`, `Neurons/Backfile`)

**Transcribed.** 1,536 bytes after Hmr: a 48 × 32 tile of palette indices, repeated for the parallax backdrop
(`vdu.c backdrop()`).

## 7. Voices (`Voices/*`, 21 files)

**Partial.** 44-byte header, then 8-bit samples in the VIDC logarithmic format.

```
word 6  len   number of sample bytes
word 7  gap   cross-fade length at the loop point (meaning inferred from SDL; marked "???" there)
word 8  rep   loop length (0 = one-shot)
```

All 21 files are stored uncompressed and `len` equals file size minus 44 in every case. Sample-byte decoding as SDL
does it (`sound.c init_mulaw`): sign in bit 0, exponent in bits 5-7, mantissa in bits 1-4, segment bases
`0, 132, 396, 924, 1980, 4092, 8316, 16764`. The other header words, the native sample rate and the per-sound pitch
units are not established.

## 8. Music (`Music1`, `Music2`; 8 tunes)

**Partial.** BodgeMusic format, magic "Bodg" at offset 0, all 8 stored uncompressed.

- From byte 8: the section list, one byte per entry, ended by a byte with bit 7 set.
- Word index `0x42 + section`: byte offset of that section's event stream.
- Events are byte pairs `(first, second)`. `first != 0`: set instrument `first & 0x1F` and pitch `second & 0x3F` for
  the next note. `first == 0`: start that note on voice `second & 3`. A pair whose `second` has bit 6 or 7 set ends
  the beat; bit 7 also ends the section.
- 4 voices. One beat lasts `2756 × 4096 / qtempo` output samples at 22,050 Hz (8 beats per second at the initial
  `qtempo` 0x1000).

The SDL synthesis (note frequency `4000 × 2^(pitch/12)`, sinc resampling) is the port's own reconstruction. The
original BodgeMusic module is ARM code only. Audio fidelity therefore has no oracle.

## 9. Save game (SDL 0.3.2 only)

The Acorn original has no save game. SDL's (`f2cd917`, 2008) stores zone and plzone bytes, a 25-byte player block, two
alien stores, then the board contents. Not an original format; not to be reproduced as part of the restoration.

## 10. Object code (`GameCode`)

Hmr-compressed (fmt 1) ARM code, 45,756 bytes decoded for the shipped game (see `HISTORICAL-PROVENANCE.md` for the
damaged unstamped copies). Not disassembled in M0.
