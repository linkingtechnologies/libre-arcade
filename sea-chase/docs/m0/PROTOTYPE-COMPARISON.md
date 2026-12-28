# Sea Chase: prototype and cartridge compared with the disk

The two AtariMania dumps were downloaded on 2026-12-28 with the owner's approval. They are **not in this
repository**; their hashes are in [SOURCE-MANIFEST.json](SOURCE-MANIFEST.json). Who dumped them, from what
and when is not stated (the files inside the ZIPs are dated August 2019).

| Download | SHA-256 of the ZIP | Contents |
|---|---|---|
| `https://www.atarimania.com/8bit/dumps/Sea_Chase.zip` | `473c1badb923189d123cdc766e9865d3a5d3294b029dde692931b889f0136c58` | `Sea Chase.car`, standard 8 KB cartridge |
| `https://www.atarimania.com/8bit/dumps/Sea_Chase_prototype.zip` | `ecd937ecc71f2bd77cb827e9f0aee0ab174f8707c6909b33f4ba21f4fd7c1129` | `Sea Chase.xex`, one segment `$4000`-`$5FFF` |

Repeat with `node tools/m0/analyze.mjs <clone> --cart "<Sea Chase.car>" --proto "<Sea Chase.xex>"`.

## Cartridge: the disk is its source

All **5,812 bytes** the disk defines are identical in the cartridge. Of the rest, a functional rebuild needs
only an `RTS` at `$BFEF` and the trailer `00 A0 00 04 EF BF` (start at `$A000`, initialise at `$BFEF`). The
remainder of the gaps is leftover memory, including 149 lines of tokenized source, all found on the disk.
The cartridge therefore confirms the relocation of `DATSEA` and `SETSEA` to `$AA00` and `$AC00`.

## Prototype: the same program before the product

Its title screen reads `COPYRIGHT 1982 / ROMOX INC`. It is laid out like the RAM test settings in the
disk's `.BAK` files (`$4000`, tiles at `$4A00`), and about nine in ten of its instructions align with the
release.

**Source lines survive in it.** Unused memory holds 333 lines of tokenized source. 331 are on the disk. The
other two are `5030 TRESINIT LDA ROUND` (release: `LDA LEVEL`) and `5150 ADC #$43` (release: `#$42`), and the
prototype's machine code does exactly what they say.

| | Prototype, 1982 | Release, 1983 |
|---|---|---|
| Form | memory image at `$4000` | cartridge at `$A000` |
| Attract mode | none, the title waits | after the tune |
| Title music | none | `PLAYER` |
| Difficulty | fixed, at what became level A | A to D |
| Time limit | `BONUS: 0000` is on screen and never counts | countdown, ends the game |
| Sinking the ship | fixed 1,000 x the new `ROUND` (1,000 to 7,000) | the remaining bonus |
| Level number | none, only `ROUND`, which stops at 7 | unlimited, so treasure shapes repeat |
| Extra submarine | none | at 10,000 |
| High score | shown, never stored | kept until power off |
| Mission result screens | none, the level just restarts | success and failure messages |
| Armed submarine | no colour change | changes colour |
| Movement sound | none | yes |
| Treasure columns | one colour clock further right | |
| Title font | thin `3`, `L`, `U` | bold, as `1983` and `DIFFICULTY` need them |

**Unchanged**: sprites, treasure shapes, game tiles, the fuel, charge column, torpedo target and jingle
tables, the drone odds (the release lengthens both tables from 8 to 11 entries for the difficulty levels),
and the code for treasure, drone and depth charge scoring.

The three tile bytes that differ belong to the two wave characters. The prototype rotates them in place at
`$4A1D`, so the image caught another phase of the animation.

This confirms the list on AtariMania and adds to it: the time limit, extra submarine, high score, level
number and armed colour were not mentioned there.

## Limits

The comparison is of bytes and disassembly. **Neither program was run.** The alignment was made with
throwaway scripts; `analyze.mjs` repeats the byte comparisons, the residue recovery and, for each missing
feature, a check that its instruction bytes are in the cartridge and not in the prototype.
