# Provenance

## What this is

Ant-Eater is a game for the Atari 8-bit computers by Ed Fries, published on an 8 KiB cartridge by Romox. This folder is a port to the browser, in JavaScript, of the program on Fries's development disk.

The audit that came before the port is in [`docs/m0/`](docs/m0/): the sources and the disk, the licence, how the program is built, and the question of likeness to other games. This file is the summary.

## Where each thing comes from

| Thing | Source | Evidence |
|---|---|---|
| `reference/edfries-anteater/` | <https://github.com/savetz/edfries-anteater>, head `e50090b6db6bf3b1a67f254b8124a911f86c3fff` (30 March 2021), without the disk image | SHA-256 in `reference/SHA256SUMS` |
| The disk image `anteater.xfd` | the same repository; **not kept here** | SHA-256 `ab783987c4beb0c7cee470d8be22e2997d42fa4697d0291acdc4da6b4fbc195d`; it also holds other companies' commercial programs |
| The cartridge image the port was checked against | built from the three object files and the character file on that disk | 8 KiB at $A000-$BFFF; not kept |
| `public/src/data.js` | the bytes of that image | `tools/extract-data.mjs`; the tables with a label in the sources are compared with them in `test/data.test.js` |
| `public/src/game.js`, `title.js` | a transcription of `dspant.src`, `bl1ant.src`, `bl2ant.src`, `bl3ant.src`, `title.src` | the oracle, see [`specs/port-map.md`](specs/port-map.md) |
| `public/src/antic.js`, `machine.js`, `pokey.js`, the page | new | `test/`, and the page driven in a real browser |

The repository's README says the disk came from Ed Fries and that Kay Savetz exported the `.src` files from it. The six exported files equal the tokenized MAC/65 files on the disk line for line, and the object files on the disk are rebuilt from them byte for byte, one of them after the edits recorded in `tools/m0/cartridge-edits.json` (eight lines of addresses and three small code differences).

## Which revision

The title screen of the disk's build says 1983 and has a choice of level. The screenshot in the upstream repository says 1982 and has none, and a 2015 interviewer of Fries states that the released version has no level choice. The disk very probably holds a later revision than the one Romox sold. This is an inference. No dump of a retail cartridge was obtained.

## The licence, and its two gaps

- The repository's `LICENSE` is the MIT text with **`Copyright (c) 2021 Kay Savetz`**. It does not name Ed Fries. The README says "Ed has released this code under the MIT License". No statement in Fries's own words was found.
- The title screen of the author's own source says **`COPYRIGHT 1983 ROMOX INC`**. Romox commissioned the game and ceased in 1984. The contract was not seen, and no successor was identified.

So the chain of rights is not established beyond the publisher's statement. The collection's owner accepted that risk when asking for the port. The upstream notice is kept verbatim in `reference/`, and it travels with the derived code and data.

Not covered by any grant, and therefore left out: the disk image and the commercial programs on it (OSS OS/A+, MAC/65, BUG/65), and the Atari fonts (the one in the computer's ROM, which the score line used, and an unused copy of part of it at $BE00-$BFF7 of the cartridge).

The title's tune is Johann Sebastian Bach's Invention No. 8 in F major (BWV 779), identified from its note values.

## Other games

The setting and the falling rocks bring Dig Dug to mind; the goal, the weapon, the way the enemies move and the cast are different, and nothing of that game is used. The arcade game Anteater (Stern, 1982) has a near identical name and the roles reversed. See [`docs/m0/IP-AUDIT.md`](docs/m0/IP-AUDIT.md). The name here is the work's own historical title.

## Not read

The AtariAge thread on the release and a newspaper profile of Fries refused automated access, and one audio interview has no transcript.
