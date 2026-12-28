# Sea Chase: M1, the executable oracle

Done on 2026-12-28, after [M0](../m0/M0-REPORT.md). The game's own code now runs in this repository, so
the rules a port must follow can be observed instead of read. The port was written afterwards, against it
(see [the port map](../../specs/port-map.md)).

## What there is

| File | What it does |
|---|---|
| [reference/](../../reference/) | frozen: the upstream text files, and Fries's own files extracted from the disk image (hashes in `SHA256SUMS`) |
| [tools/lib/cartridge.mjs](../../tools/lib/cartridge.mjs) | builds the 8 KB cartridge window from those files |
| [tools/lib/atari.mjs](../../tools/lib/atari.mjs) | a minimal Atari: 6502, the ANTIC modes used, players, missiles, collision registers, vertical blank |
| [tools/lib/drive.mjs](../../tools/lib/drive.mjs) | starts games, reads and places things by the source's labels |
| [test/oracle.test.js](../../test/oracle.test.js) | the rules, as tests on the running cartridge |
| `tools/play.mjs`, `tools/measure-timer.mjs` | the pictures below; the length of every level |

`npm test` needs only Node. No Atari ROM is used: an original font stands in for the ROM's characters.

## Observed

The cartridge boots to the title, plays its tune, starts a game, and runs the attract mode by itself.

| Rule ([game analysis](../m0/GAME-ANALYSIS.md)) | Seen in the running game |
|---|---|
| fuel lasts about 22 s, then the submarine sinks | yes |
| time limit of levels 1-8: 134, 134, 401, 134, 134, 401, 935, 267 s | **yes, all eight**, measured with `tools/measure-timer.mjs` |
| the limit counter climbs back up where the borrow is dropped | yes: 60, 120, 420 and 80 times on levels 3, 6, 7 and 8, never on the others |
| running out of time ends the game | yes |
| mine costs a submarine | yes |
| eleven treasures, then the missile; 20 x level each; colour change | yes (levels 1 and 4) |
| missile on the ship: level won, bonus paid, next level | yes |
| missile misses: same level again | yes |
| extra submarine at 10,000 points | yes (that it is only given once was not tried) |
| drone torpedoed, or run into a mine: 250 | yes, both |
| depth charge torpedoed: 5 | yes |
| game over, back to the title, high score kept | yes |
| SELECT changes difficulty, OPTION pauses | yes (difficulty B) |

One thing reading the source had not brought out: a missile that touches the ship **and** something solid
in the same frame counts as a miss. The depth charges fall exactly in the open columns between the mines,
so a charge under the ship spoils an otherwise good shot.

Not tried: a drone or its torpedo hitting the submarine, an exploding charge or the sea bed hitting it.

## Pictures

| Title | Level 1 | Armed |
|---|---|---|
| ![title](../../evidence/m1/title.png) | ![level](../../evidence/m1/level-start.png) | ![armed](../../evidence/m1/armed.png) |
| **Charges** | **Ship sinking** | **Result** |
| ![charges](../../evidence/m1/charges.png) | ![sinking](../../evidence/m1/ship-sinking.png) | ![result](../../evidence/m1/mission-successful.png) |

## How far to trust it

The code is the original one and matches the cartridge. **The machine around it is ours, and has not been
compared with a reference emulator or with real hardware.** Where they could differ:

- cycles per scan line are approximate, and the vertical blank routine takes no time;
- `RANDOM` is a seeded generator, so charges and drones do not follow a real machine's sequence;
- the palette is approximate and the status and message lettering is the replacement font;
- POKEY is not sounded: register writes can be logged, nothing has been listened to.

The tests place objects and then let the drawn pixels collide. Several also keep the submarine out of
harm and fuelled by clearing its collision latches, to reach the rule under test.

## Corrections made while porting

Comparing the port's pictures with this machine's showed two faults of the machine, both fixed:

- the ship and the drones were drawn over the scenery; the game's priority setting puts them behind it;
- after waiting for the end of a line the processor ran on only after the next line's interrupt, so one
  band of sky began a line late.

The pictures above were made again after the first. The second changes one line of the sky.

## For the port

- Game logic advances once per vertical blank and counts in frames: a port can step at 59.92 Hz.
- A collision is seen one blank after the frame that drew it, and the latches are cleared at its end.
- Keep the counter's dropped borrow: it sets the real length of levels 3, 6, 7 and 8.
- Next: port to JavaScript in lockstep with this machine, comparing variables **and pictures**.

Before a public release the M0 questions stand: the Romox frame and name, the title tune, the fonts.
