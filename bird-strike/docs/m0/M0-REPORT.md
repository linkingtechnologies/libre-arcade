# Bird Strike: M0 audit

Bird Strike, by Andy (Andrew) Frigaard, published by Firebird Software in 1984 for the BBC Micro.
Audit date: 2026-12-28. Repository examined: `https://github.com/qurm/BirdStrike`, commit `b137045` (2021-08-10).
Nothing from it is vendored here yet.
Added the same day: comparison with the released disc binary (section 3).

## Verdict

**GO, with conditions.** The author's GPL v3 release is usable, and the 1984 disc material is enough to rebuild the
program and use it as an executable oracle. The modern folders are not a safe baseline:

| Finding | Evidence |
|---|---|
| `Build/` at the last commit does not assemble: three constants are never defined | measured |
| With the constants supplied, `Build/` at the last commit has a new defect that wipes game data at every level (`LDY` without `#`) | measured |
| The first `Build/` that can be completed (`6fd80ee`) matches the 1984 game code in all but 10 of 2,832 bytes, each one accounted for | measured |
| The 1984 program writes past its bomb list from level 12 and crashes in level 22 | measured |
| `Clean/`, offered as the improved version, crashes in level 9 | measured |
| The committed `Clean/BIRDS` is not what the committed `Clean/` sources produce | measured |
| Released disc binary: its game code is the 1984 code, apart from two relocated call targets | measured |
| `6fd80ee` shares 7,056 of 7,168 bytes with it, so it is close to the release but not identical | measured |
| Equivalence with the tape release | **not verified** (only the circulating disc binary was compared) |

## Method and limits

"Measured" means reproduced by `tools/m0/verify.mjs` from a clone of the repository:

```
git -c core.autocrlf=false clone https://github.com/qurm/BirdStrike <dir>
node tools/m0/verify.mjs <dir> [<path to $.BirdSk2>]
```

The optional file is the released disc binary as published in <https://github.com/iainfm/BirdStrike> (7,680 bytes,
SHA-256 `1a999976925f161cf672472da5017e5e81c3ec505a1539c45b97dae9903cc639`, downloaded on 2026-12-28 with the owner's
approval). McLaren calls it the original `BIRDSK2`. It is not vendored.

- BeebAsm was not used. `tools/m0/asm.mjs` is a small assembler written for this audit. It reproduces the committed
  `Clean/BIRDS` byte for byte (SHA-256 starts `679370ece72d491d`), which is the check on the assembler itself.
- The game was run on `tools/m0/machine.mjs`, a 6502 with stubbed operating system calls, silent, without drawing
  lines or text. It was not run on a BBC Micro, BeebEm, b-em or JSBeeb. Level numbers and crash points come from
  runs where the player is kept alive and each level is completed by setting the game's own "level complete" flag.
- Graphics and collision analysis is a reading of the source, cross-checked by the runs where stated. No frame was
  rendered.
- Web facts were read on 2026-12-28 and are cited with their address.

## 1. The 2021 GPL release

- `LICENSE` holds the GPL version 3 text, identical to the one at the root of this collection. It was added on
  2021-06-20 in the repository's "Initial commit".
- No source file carries a licence notice (headers say "(c) Andy Frigaard 1984 to May 2021"), the README does not
  mention the licence, and nothing says "or later". By the collection's rule this is **GPL-3.0-only**.
- Link between author and repository: in the Stardot thread <https://stardot.org.uk/forums/viewtopic.php?t=22559>
  the author (user "Friga") says they posted the source to `qurm/BirdStrike`.
- The game itself shows "FIREFLY (c) Andrew Frigaard" on its title screen and contains "(c)A.E.Frigaard 1984".
  The author says in the same thread that Firebird offered terms and paid a royalty. No contract or statement by
  Telecomsoft's successors was found. Residual risk: low, but not documented away.
- The licence covers what is in the repository. It does not cover the tape loader and its music, the cassette inlay,
  or the Acorn Electron conversion, none of which are there.
- The Internet Archive item <https://archive.org/details/bird-strike-1984-src> holds the snapshot at commit
  `5f53732`, which is incomplete (see section 3).

## 2. The three directories

| Directory | Content | Nature |
|---|---|---|
| `Original/` | `$.S`, `$.PIGSRCE`, `$.OLDSRCE` (BBC BASIC with inline assembler), `$.G`, `$.X`, `$.HSTRS` (binaries), `!BOOT`, `KEYS`, `.INF` files | 1984 disc backup. The `.bas` text copies match the tokenised files line for line. |
| `Build/` | BeebAsm sources, `X.bin`, `G-Note.bin`, `G-Plane.bin` | 2021 transcription with comments. The three `.bin` files equal the matching bytes of `$.X` and `$.G`. |
| `Clean/` | Reworked BeebAsm sources, `BIRDS`, `BS_Clean.ssd`, notes, listing | 2021 new version by the author: relocated, table-driven levels, rewritten bomb code. |

The disc image `BS_Clean.ssd` holds two files only, `BIRDS` (equal to `Clean/BIRDS`) and `!Boot`.

### How the 1984 program was put together

`!BOOT` loads `$.X` (sprites), then `$.G` (game code and graphics, saved as memory), then runs the BASIC program
`$.S`, which assembles the main loop into `&1400`, `&1778`, `&1E00` and `&2970` and patches six places inside the
`G` code. `tools/m0/rebuild1984.mjs` performs exactly these steps, so the 1984 program can be rebuilt from
`Original/` alone. The `git` date 1984-06-01 on the first commits was set by hand. It is not a file timestamp.

## 3. 1984 source and disassembly

### Code with a surviving 1984 source

- **`$.S`** (final): main loop, game start, scoring, level change, notes and tune playing, keys, title screen,
  game over, bonus. All three of its code regions reappear in `Build/`.
- **`$.PIGSRCE`** (intermediate): spare-life icon, player hit sequence, pigeon.
- **`$.OLDSRCE`** (earliest): player gun, bullets, planes, explosions, bombs, sprite plotting, random numbers,
  sound envelope setup.

`$.PIGSRCE` and `$.OLDSRCE` are earlier revisions: the final bytes are in `$.G`.

### Code that exists only as binary in `$.G` (recovered by disassembly)

`draw_stave`, `plane_hit` (kill markers), `draw_backgnd_art`, `plot_clouds`, `def_log_colour`, `scr` (vertical sync)
and `plot_score`: 7 of 27 routines, 178 of 1,096 instructions in `&21EE`-`&2CFF` (16%). The method is a match of runs
of four opcodes against each source (table in the `verify.mjs` output), so it shows where source text survives, not
authorship.

Data present only in binaries: note lists and tunes, scenery line data and sprite address table, all sprites, sound
envelopes and `SOUND` blocks, title screen.

### Does `Build/` match the original?

The README and the Stardot thread say `Build/` produces a binary identical to the published tape, without protection
and loader, with no fixes. Checked commit by commit:

| Commit | As committed | With the missing constants supplied |
|---|---|---|
| `5f53732` (first release, 2021-06-20) | fails: `GG-01.asm` and `GG-02.asm` are missing | fails |
| `6fd80ee` | fails: `mini_gun_sprite_addr`, `explosion_sprite_addr` undefined | assembles |
| `883d6fb`, `b137045` | fails: those two and `plane_sprite_addr` | assembles |

Constants used here: `&1910`, `&1928` (both from the sources' own comments), `&2F00` (the value in `6fd80ee`).

**`6fd80ee` against the rebuilt 1984 program.** In the game code area 2,822 of 2,832 bytes are identical. The other
10 are: two relocated call targets (`&22B7`, `&2B68`), the pigeon counter address (4 bytes: `Build` uses `&1D54`
where 1984 uses `&02FC`, which its own comment calls a possible bug in the release), and four instructions that were
saved inside `$.G` in their temporarily disabled state (`RTS`). In the code from `$.S`, the differences are:

- `*FX200` argument 3 instead of 1, and four new instructions that disable cursor editing;
- the Escape key exit is replaced by a plain `JMP`;
- two padding bytes.

The source comments say these lines were added to agree with a disassembly of the release. The released binary confirms
it: the published game is a later revision than `$.S` on the backup disc.

**Later commits** change four things against `6fd80ee`:

1. Two writes to the video palette register around sprite drawing, a timing aid that the source comments describe as
   a red indicator.
2. `LDY #&54` became `LDY cloud_sprite_offset_list-bullet_list`, without `#`. It now reads zero page `&55`. Unless
   `&55` happens to hold `&54`, the level set-up loop wipes the wrong bytes: in the runs with `&00` or `&FF`, the
   tracking value, bomb timer and sound envelopes are zero from level 1. With `&54` it behaves like 1984. What `&55`
   holds on a real machine was not tested.
3. Bullet list size 8 instead of 6.
4. The definition of `plane_sprite_addr` was removed.

The released binary has `LDY #&54`, a bullet list of 6 and no palette writes, so all four are departures from it.

### Against the released disc binary

`$.BirdSk2` loads at `&1200` and starts at `&1300`. Its first 512 bytes are a start-up routine, which restores the
operating system vectors used by the loader, and a saved copy of zero page. The game is in `&1400`-`&2FFF`.

**Against the program rebuilt from `Original/`:** 2,832 of 2,834 bytes in `&21EE`-`&2CFF` are identical. The two that
differ (`&22B7`, `&2B68`) are call targets moved by the four added instructions. The `$.G` file on the backup disc is
therefore the released game code, and the reconstruction from `Original/` is confirmed.

**Against `Build/` at `6fd80ee`:** 7,056 of 7,168 bytes are identical. All differences:

| Address | Bytes | Release | `Build/` |
|---|---|---|---|
| `&1669`-`&169F` | 54 | title credit "FIREBIRD (c) Andrew Frigaard" | "FIREFLY (c) Andrew Frigaard", as in `$.HSTRS` |
| `&18FE`-`&1909` | 12 | copy protection check on zero page `&5D` | omitted, as the README says |
| `&2421`, `&2464` | 4 | pigeon counter at `&02FC` | moved to `&1D54` |
| `&286E`, `&295E`, `&29F7`, `&2C45` | 4 | routines saved in their disabled state | enabled |
| `&2D0A`-`&2D31` | 37 | leftover contents of the bullet and plane lists | zeros |
| `&2FFF` | 1 | `&3A` | `&00` |

The last three rows are state that the game overwrites or that sits at the edge of sprite data. The substantive
differences are the title credit, the protection check and the pigeon counter. The last one is a silent change of
behaviour, against the statement that there are no fixes. `Build/` at the last commit shares only 6,132 bytes.

**`Clean/BIRDS`** contains the two palette writes of point 1, while the committed `Clean/SS-03.asm` has them
commented out. Re-enabling them reproduces the binary exactly.

## 4. Graphics

- MODE 2 (160 x 256, 16 logical colours), 20 KB of screen memory at `&3000`. Code, data and sprites of the game live
  in `&1400`-`&2FFF`.
- Sprites are written straight into screen memory. Planes, pigeon, gun, bullets, bombs and explosions use **XOR**, so
  drawing the same sprite again removes it. Stave notes use OR, score digits a plain copy.
- Planes are 16 x 8 pixels (64 bytes, four types), with zero bytes skipped. A sprite that straddles two character
  rows is drawn by two loops. Planes and pigeon move 2 pixels at a time horizontally.
- Stave and scenery are drawn once per level with the operating system's `PLOT` commands. Sprites then add detail.
- **Clouds as a foreground layer:** the game reprograms logical colours 8-15 (normally flashing) all to white, and
  clouds are written as colour 15. A sprite XORed onto a cloud gives another colour between 8 and 15, still white, so
  planes and pigeons appear to pass behind the clouds at no cost.
- Speed tricks: self-modifying code to change sprite sources and loop lengths, and to switch whole routines off by
  writing `RTS` over their first instruction during the death sequence. Vertical sync is polled from the VIA.
- A background colour flash marks a hit on the player.

## 5. Collisions

Two different methods:

- **Bullet against plane:** coordinates. A hit needs `0 <= dy < 8` and `0 <= dx < 7`. Only `dx = 3` destroys the
  plane; any other value is a wing hit (10 points, bullet consumed). Both can release a pigeon if none is in flight.
- **Bullet against pigeon:** coordinates, `0 <= dy < 7`, `0 <= dx < 3`.
- **Player:** screen memory. After erasing the gun and moving it, the game reads five bytes where the gun will be
  drawn. Anything non-zero there (a bomb, a plane) is a hit.

There is no bullet against bomb test.

## 6. Waves and progression

Level 1, measured: at most one plane in flight, two bullets, one bomb. Six planes wait in formation and dive one at a
time. A level ends when the stave is complete (1,500 point bonus) or when all six planes are gone.

| Element | 1984 behaviour |
|---|---|
| Pigeons needed for the stave | 12, 11, 8, 12 for levels 1 to 4, then repeating |
| Plane shape | four types, one per level, repeating |
| Tune phrase | four phrases, one per level, repeating |
| Tracking value (smaller follows the player more closely) | 30, minus 2 on every odd level, down to 14 from level 17 |
| Bomb timer | 47 main-loop passes, down to 39 |
| Simultaneous bomb slots | equal to the level number, with no limit |
| Bullets | 2, rate limited by an 18-pass counter |
| Score | plane 150, wing 10, pigeon 100; extra life at 5,000 and at 10,000 |

`Clean/` replaces this with tables of eight entries: faster and more numerous bullets, up to 10 bombs, and bomb speed
rising from level 5.

## 7. Historical bugs in advanced levels

**1984 program.** The bomb list at `&2D47` has room for 11 slots before the next data at `&2D5F`, and the slot count
is raised by one at every level without a limit. The bomb routine treats whatever bytes it finds there as bombs, moves
them and draws them.

| Level | First write made during play into data that is not a bomb |
|---|---|
| 12 | cloud sprite table (visible when the next clouds are drawn) |
| 17 | pigeon animation table |
| 22 | bullet and bomb sprite pointers, then crash in the same level |

The level and crash point were the same with 100, 600 and 1,500 main-loop passes per level. They agree closely with
Iain McLaren's independent report (<https://github.com/iainfm/BirdStrike>): corruption after level 13, crash when
level 23 loads. **The released disc binary gives the same result:** first writes at levels 12, 17 and 22, crash in
level 22. The bbcmicro.co.uk entry warns of the same (<https://bbcmicro.co.uk/game.php?id=166>).

**`Clean/`.** The author rewrote level parameters as tables "using level 8 for all subsequent", but the limit is
missing (`LDY fc: DEY`, next to the comment `TODO cap the level at 8`). Level 9 reads past the tables, finds 47 as the
bomb count, overruns the zero page list and crashes within a few passes.

**`Build/` at `6fd80ee`** behaves as 1984. At `b137045` see section 3, point 2.

## 8. Later versions, emulation and ports

**Official.** None from the publisher. From the author only `Clean/` (2021), with no tag or release. The last commit
is from 2021-08-10.

**Unofficial.**

- McLaren's fixed version, listed as a hack: <https://bbcmicro.co.uk/game.php?id=3541>.
- McLaren's reassemblable disassembly: <https://github.com/iainfm/BirdStrike> (no licence seen on the page).
- McLaren's GameMaker re-creation, alpha, 2023: <https://github.com/iainfm/BSGM>,
  <https://gx.games/games/qtgoj4/bird-strike/> (no licence stated).

**Emulation is not a port.** The "play online" link in the README runs the 6502 binary inside JSBeeb, a JavaScript
BBC Micro emulator. `Clean/build.cmd` likewise copies the disc image into a local JSBeeb folder. No native web port of
the 1984 code was found. The GameMaker project is a re-creation, not a translation of the code.
`k28p57st57-hub/bird-strike` shares only the name.

## 9. Music audit

Independent of the game code's licence. Nothing was played or downloaded, and no notes are written here.
Identification is from the interval pattern of the game's own tables, from memory, not against a score.

| Tune (offset in the table at `&23B2`) | Notes, seconds | Used | Identification | Status |
|---|---|---|---|---|
| 0, 17, 34, 51 | 8, 8, 8, 6 notes; about 22 s | one per level; all four with the staves as reward every fourth level | refrain of "Battle Hymn of the Republic" / "John Brown's Body" (the author names it "Mine eyes have seen the glory") | 19th century melody, public domain |
| 64 | 4; 1.5 s | player appears | opening motif of Beethoven's Fifth Symphony. The author does not mention it | public domain |
| 73 | 8; 3.5 s | new game | **not identified** | open |

One voice (channel 1, envelope 5). The game waits while a tune plays.

**Outside the repository.** The tape loader played "It's a Long Way to Tipperary" (Judge and Williams, 1912). Sources
attribute the loader arrangement to Melvyn Wright; the author is not sure whether they or Firebird made it. The
composition is out of copyright as far as general knowledge goes (authors died 1938 and 1924), not checked further.
**The arrangement is a separate work, not covered by the GPL release and not cleared.** It is in neither the sources
nor the disc image.

The author says David Gardener, a friend of their father, helped with the melodies; the first name of the thanks
string in the code is "David". No separate permission is recorded for that help.

## 10. Quality of the technical documentation

| Area | Assessment |
|---|---|
| Preservation of the originals | **Very good.** Tokenised files, text copies, `.INF` load addresses, three stages of development. |
| README | **Fair.** Clear story and purpose. File list unfinished, no licence note, no BeebAsm version. |
| Source comments | **Uneven.** Many headers and addresses. Also open TODOs, stale or wrong notes (bit `&20` is called unused but is the player hit flag), list layouts described inconsistently. |
| Data formats (lists, tunes, sprites) | **Weak.** Scattered in comments, no specification. |
| Build reproducibility | **Poor.** `Build/` does not assemble as committed; `Clean/BIRDS` differs from its sources. |
| Original documentation | **Missing.** No inlay, instructions, design notes or tape image. |
| `Clean/notes.todo` | **Useful.** Task history and profiler data from the 2021 rework. |

Third-party sources add what is missing: the Stardot threads, McLaren's disassembly, the Acorn Electron World page
<http://www.acornelectron.co.uk/info/electron/firebird/Birdstrike-V1.html>.

## 11. Historical value

**High.**

- A commercially published 1984 British budget game whose source was released by its own author under a free licence.
- Three successive states of the code survive, showing how a game was grown by patching saved memory when source and
  object could no longer fit in RAM together. That working method is rarely documented this concretely.
- Real techniques of the period in compact form: XOR sprites, palette layering, self-modifying code, screen-memory
  collision.
- An unusual design: a shooter in which the player assembles a melody.
- The recovery is itself instructive: the publicly described "byte for byte" build can be tested, and the test changes
  the picture.

Modest points: a small game, one screen, limited fame.

## 12. Not verified

- The tape release was not compared, only the circulating disc binary. McLaren's repository also holds
  `decryptedtape.bin` (7,168 bytes), which was not downloaded.
- No run on real hardware or a full emulator. No sound or picture was checked.
- McLaren's fix was not examined. Pages 4 to 10 of the Stardot disassembly thread (t=23155) and the bug thread
  (t=21429) were not read.
- The 8-note opening tune.
- Which Electron release date is right (sources say 1984 and 1985), and who made that conversion.

## 13. Recommendation for M1 and decisions for the owner

1. **Baseline:** the released disc binary for behaviour. For readable source, `Build/` at `6fd80ee` plus two constants,
   restoring the release's title credit and pigeon counter address. Not `b137045`, not `Clean/`.
2. **Oracle:** the original code runs headless, so a JavaScript port can be compared with it state by state (level 1 of
   the collection's verification hierarchy). `machine.mjs` needs line plotting and text before pictures can be compared.
3. **Level bug:** recommended to limit bomb slots to 11 and record it as the one fix, or keep the original behaviour
   on purpose.
4. **Music:** keep the two identified pieces; identify or replace the 8-note tune; do not use the loader tune
   arrangement.
5. **Tape version:** optionally fetch `decryptedtape.bin` to settle whether the tape differs from the disc binary.

The defects in sections 3 and 7 would be worth reporting to the author. Nothing has been sent.
