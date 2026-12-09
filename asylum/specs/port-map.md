# Asylum: port map (M1)

Status: written in M1 (2026-12-08). The owner approved the decisions D1-D6 as
recommended on 2026-12-08 (summarised in the section on the shipped code below), and this map follows them. M2 (2026-12-08) wrote the first modules: `data.js`, `fastspr.js`,
the screen and play-area routines of `render.js`, and the drawing routines of `hud.js` and `text.js`, each checked
against the shipped GameCode. M3 (2026-12-09) wrote the player (`player.js`, `bonus.js`),
the routines it calls (`collision`, `platforms`, `objects`, `bullets`, `projectiles`, `explosions`, `wakeup`, the bombs in
`board.js`), the start-of-game routines and the loader (`game.js`, `loader.js`), each checked the same way. M4 (2026-12-09) wrote the rest of
the world: `aliens.js`, the platform objects of `platforms.js`, the collision tables, `moval`/`procal`, `project`,
`bullets`, `alfire`, `wakeupal`, `fuelairproc`, `saveal`/`restoreal`. Where a routine
sits in a different module from the one planned below, the module table's D2 ranges are approximate: the routines of
D2:27490-27860 (`blowup`, `emberbooby`, `emberbomb`, `normbomb`, `fuelbomb`, `plcolcheck`, `settestal`, `dvcheck`) went
with the objects and collision tables that use them (`platforms.js`, `aliens.js`, `collision.js`, `objects.js`), not to
`player.js`. M5 (2026-12-09) wrote the game flow: `menus.js`, `files.js`, `io.js`, `store.js`,
`keymap.js`, `loadzone`, the generators `game` and `run` in `game.js`, `bonusplot`/`bonusreset` in `bonus.js`,
`zonecheatread`/`cheatread` in `input.js`, and a FastSpr clip window and clear window in `fastspr.js`. Placement differs from
the table below for: `escapehandler`, `loselife`, `rejoin` and `clearkeybuf` (in `menus.js`, not `game.js`/`input.js`);
`getlevelfiles`, `retrievebackdrop` and `getneuronfiles` (in `loader.js`, not `files.js`); `checkifarm3` (not ported: the host's
`g.arm3`; `setdefaults` reads it); the path strings of `saveconfig` (not ported: the engine's files are keyed by name, and the
browser's storage keys are `config`, `idpermit` and `scores-*`). The routines that wait are generators (`yield` at each vertical
sync) and a "returns V" is a returned `true`; every routine of the table that M5 wrote was compared as part of the flow
fixture (`tools/m5/flow-fixture.mjs`: the picture and state after every display flip, level 1 of the verification hierarchy, the
shipped GameCode run as the oracle), not routine by routine. The rest of this file still plans the port.

## 1. What is being ported

**The canonical engine source is the final D2 with three edits**: `AsylumSrc/Asylum/Asylum/!Asylum/Sources/D2`
(1995-07-03) with the edits in `tools/m1/d2-shipped-patch.json`, applied in memory (the historical file is never
changed). With those edits, D2 assembles to the shipped object code: `HamAsylum/!Asylum/Code/GAMECODE` (1995-01-30),
which is byte-identical to the GameCode that 2.01 ships. Every byte agrees except the ones that cannot come from the
source:

- 243 alignment bytes (BASIC skips them without writing, so they hold whatever memory held);
- 72 bytes that D2 fills with `RND` at assembly time (`strengthcol`, D2:59730 and 59755);
- 6 words of SIN/COS tables that differ by 1 in the last place (BASIC V's 5-byte floats against IEEE doubles);
- 1 word holding an absolute address (`EQUD aljerr`, the code was assembled at &3E21C).

The tools are `tools/m1/d2-asm.mjs` and `tools/m1/d2-compare.mjs`; the results are in `evidence/m1/d2-vs-gamecode/`. The
three edits change behaviour; the owner chose the shipped code as canonical (decision D1).

D2 line numbers below are those of the final D2 file. The edits add line 2315 (`BL showhighscore`) and replace lines
2310, 2391 (as 2395), 2400 and 52751.

### What the evidence now supports

| Level (root `AGENTS.md`) | What it covers for Asylum |
|---|---|
| Source identical to the shipped program | Reading the canonical source is reading the program players had in 1995, instruction for instruction. Not an execution: it says what the code is, not what it did on a given frame. |
| 1, executable oracle | SDL 0.3.2, built headless (`tools/m1/oracle/`), for everything SDL does as D2 does. Its known differences are listed in the Notes column below. It is a port, not the original. |
| 2, hand-computed values | Generator steps (`tools/m1/d2-random.mjs`), fixed-point arithmetic, tables. |
| 3, source-level review | Every routine, transcribed from the canonical source. |

An oracle that runs the shipped GameCode itself (an ARM2 emulator with the game's SWIs re-created; no RISC OS ROM
needed) gives level 1 for the original. The owner approved it (D5), and M2b built it: `tools/m2b/`. Its first comparison with SDL found two more SDL port defects and one more literal quirk,
noted below under `plmove` and `initbultab`.

## 2. Transcription rules

1. **Names**: a JS function per D2 routine, named exactly as the D2 label (`plmove`, `bcheck`, `alien7`), so any line of
   JS can be found in D2 and the other way round. The labels inside a routine become labels of a loop or block in that
   function, or comments, never new functions.
2. **State**: the variables D2 keeps at `R12` offsets (`o+n` in D2:1100-2000) become fields of one state object with
   the same names (`v.rnseed`, `v.plstrength`). The tables D2 keeps in its storage area (`alofs`, `projofs`, `bulofs`,
   `colchofs`, `saveareaofs` and so on, D2:800-900) become typed arrays with D2's entry layout, indexed as D2 indexes
   them.
3. **Arithmetic**: 32-bit integers throughout (`| 0`, `>>> 0`, `Math.imul`), ARM shifts as written (`ASR` is `>>`,
   `LSR` is `>>>`, `ROR` through a helper), byte stores truncated (`& 0xff`). D2's 8.8 and 20.12 fixed point stays as
   it is. No floating point in game logic.
4. **Flags**: where D2 keeps a condition flag alive across a call (`BL` then `BVS`, as in `game` after `showhighscore`,
   or `MOVS PC,R14` returning with V set from `makebul`), the JS function returns that flag as a value, and the caller
   tests it where D2 tests it. Each such case is commented with its D2 line.
5. **Literal quirks stay**: instructions that do not do what their author probably meant (`MOVMI R0,R0` in
   `alspinfire`, `MVNMI` used as an absolute value in `makebul`, the self-erasing weapon-message table) are transcribed
   as they are, with a comment. Decision D2 in the closure report.
6. **Data the source cannot reproduce comes from the GameCode bytes**, not from new computation (section 5).
7. **Platform work is re-created, not ported**: the four modules (Blitz, FastSpr, BodgeMusic, Stasis) and the RISC OS
   calls are replaced by browser code with the behaviour D2 relies on. Their machine code is evidence only.

## 3. JS modules

All under `public/` (M2 onwards), plain ES modules, no build step.

| Module | D2 lines | Contents |
|---|---|---|
| `game.js` | 2050-3274, 46650-47049, 47265-47634, 57210-57419, 58365-59159, 59410-end | start-up, main loop at 50 Hz, zone flow, lives, restart, set-up of tables |
| `collision.js` | 3275-3564, 27020-27489, 36110-37394, 37820-38539 | bank switching of the collision lists, collision tests |
| `sound.js` | 3565-4354, 48365-48650, 50030-50075, 50630-51065, 53650-53710, 57860-57915, 58540-58585 | `makesounds`, `bidforsound`, `soundupdate`, the test sounds, the music calls: each SWI to Stasis, BodgeMusic or the sound system is recorded, as the oracle records it (M6); `audio.js` and `engine/audio-model.js` make the sound from the records (a reconstruction, not a port: rule 7) |
| `text.js` | 4355-4959 | scrolling messages |
| `bullets.js` | 4960-6874 | alien fire and the 64 bullets |
| `projectiles.js` | 6875-8984 | the player's 32 projectiles |
| `objects.js` | 8985-9359, 13060-14119 | object creation, save/restore on neuron entry, the object loop |
| `player.js` | 9360-9959, 27490-29584, 31215-36109, 38540-39759, 40175-40989 | player movement, death, plotting, weapons, board collision |
| `hud.js` | 9960-11364 | score, strength bar, lives |
| `explosions.js` | 11365-12469 | explosions, fuel-air, embers, atom bombs |
| `wakeup.js` | 12470-13059 | waking objects as the screen scrolls |
| `aliens.js` | 14120-26344 | the 14 alien types, decorations, extenders, object types reached from `aljumptab` |
| `platforms.js` | 26345-27019, 37395-37819 | the 5 platform types and platform fire |
| `bonus.js` | 29585-30449, 40020-40174, 42065-44049 | bonuses, bonus rooms |
| `input.js` | 30450-31214, 48090-48174 | keys, cheat keys |
| `board.js` | 39760-40019, 40990-42064, 44050-45179 | tile translation, bombs, targets, deletion |
| `render.js` | 45180-46649, 47050-47264, 47635-48089, 59160-59409 | maze and backdrop plotting, screens, decompression |
| `menus.js` | 48175-52499, 57420-58364 | options, key definition, prelude, high scores |
| `files.js` | 52500-56649 | loading data (fetch), configuration and Idpermit (`localStorage`) |
| (none) | 56650-57209 | RISC OS error, exit and upcall handlers: not ported |

## 4. Routine table

263 routines (targets of `BL`, entries of the jump tables, and the entry point) hold all 738 labels of the canonical
source. Each routine becomes the JS function of the same name in the module shown; each internal label stays inside
it. Generated by `tools/m1/port-map-table.mjs` from `evidence/m1/d2-index.json` (which also lists each routine's calls,
callers and SWIs); the Notes come from `tools/m1/port-map-notes.json`. `#n` numbers the differences between SDL and the original found in M0 and M1.
The SDL counterpart is the same-named C function where one exists; a missing one means the C code is organised
differently there, not that the behaviour is missing.

Reproduce (from `asylum/`, with the SDL 0.3.2 sources extracted from `reference/sdl-0.3.2/asylum-0.3.2.tar.gz` into
`<sdl>`):

```
node tools/m1/d2-index.mjs reference/original-source/asylumsrc.zip evidence/m1/d2-index.json
node tools/m1/d2-random.mjs reference/original-source/asylumsrc.zip evidence/m1/d2-index.json <sdl>/asylum-0.3.2 evidence/m1/d2-random.json
node tools/m1/port-map-table.mjs evidence/m1/d2-index.json <sdl>/asylum-0.3.2 specs/port-map.md tools/m1/port-map-notes.json
```

<!-- BEGIN ROUTINE TABLE (tools/m1/port-map-table.mjs) -->
| D2 routine | D2 lines | Reached by | Planned JS module | SDL 0.3.2 counterpart | Internal labels (same JS function) | Notes |
|---|---|---|---|---|---|---|
| `init` | 2050-2549 | entry | `game.js` | `init` asylum.c:54 | `playloop` `zonedone` `abort` `varstr` `restoreR12` `notgotlevel` `endmes` | Starts in the shipped code at the GameCode entry; `checkifarm3` result only picks speed defaults (#31). |
| `game` | 2550-3274 | BL | `game.js` | `game` asylum.c:115 | `zonerestart` `mainrestart` `mainloop` `rate50link` `rateskip` `switchzone` `playerdead` | Main loop D2:2695-3105: fixed 50 Hz step, double step when two vsyncs pass (#7, #8; SDL runs 100 Hz). Zone done: `BodgeMusic_Start(3,0)` D2:2405-2415 (#16; SDL uses (1,0)). Shipped code (d2-shipped-patch.json): zone done only when `neuronctr` = 8 (`BEQ`), and `showhighscore` after a game that ends otherwise; the final D2 and SDL use `>=` and SDL shows scores on both paths. |
| `switchcolch` | 3275-3374 | BL | `collision.js` | `switchcolch` alien.c:1297 |  |  |
| `switchbank` | 3375-3409 | BL | `collision.js` | `switchbank` vdu.c:75 |  |  |
| `switchbankins` | 3410-3534 | BL | `collision.js` | - |  |  |
| `switchfspbank` | 3535-3564 | BL | `collision.js` | - |  |  |
| `makesounds` | 3565-3919 | BL | `sound.js` | - | `loop50` `nosetvolslide` `nosetpitchslide` `soundmade` `soundskip` |  |
| `bidforsoundforce` | 3920-3964 | BL | `sound.js` | `bidforsoundforce` sound.c:25 |  |  |
| `bidforsound` | 3965-4354 | BL | `sound.js` | `bidforsound` sound.c:34 | `bidforexplo` `soundclaim` | Volume is compared and stored as a byte: callers can pass values above 127 (see `alspinfire`). |
| `showtext` | 4355-4389 | BL | `text.js` | `showtext` asylum.c:218 |  |  |
| `texthandler` | 4390-4474 | BL | `text.js` | `texthandler` vdu.c:264 | `loopa6` |  |
| `textproc` | 4475-4704 | BL | `text.js` | - | `loopb1` `loopa7` `textdone` `textdelete` |  |
| `message` | 4705-4859 | BL | `text.js` | `message` vdu.c:197 | `loopa8` `messageproc` `loopb0` |  |
| `startmessage` | 4860-4899 | BL | `text.js` | `startmessage` vdu.c:842 | `startmess` |  |
| `deathmessage` | 4900-4959 | BL | `text.js` | `deathmessage` vdu.c:847 | `deathmess` |  |
| `alfire` | 4960-5429 | BL | `bullets.js` | `alfire` player.c:613 | `nofoundtarget` `foundtarget` | Random sites: 2 in D2, 3 `random()` calls in SDL's `alfire` (player.c:615-616). |
| `bullets` | 5430-5509 | BL | `bullets.js` | `bullets` bullet.c:62 | `loop71` |  |
| `foundbul` | 5510-6384 | BL | `bullets.js` | label bullet.c:72 (in bullets) | `bulnoacc` `bulnohome` `bulhitins` `bulhit` `bulhitcont` `nobultarget` `bulnodestroy` `buldestroy` `splittab` `bulsplit` `loop75` `bulletkill` |  |
| `makebul` | 6385-6874 | BL | `bullets.js` | `makebul` bullet.c:186 | `loop72` `loop69` `foundmakebul` `loop68` `nozapsound` | #33: the `LDRNE` after `loop68` always runs (flags from `CMP R8,R9`, never equal at exit), so the zap sound check always happens; SDL's commented-out `return` is right. Distance uses `MVNMI` (one's complement), not `abs()` as in SDL. |
| `project` | 6875-6954 | BL | `projectiles.js` | `project` projectile.c:51 | `loop41` | #15: SDL's weird-split change (projectile.c:120, "better than original") is not carried over. |
| `foundproj` | 6955-8744 | BL | `projectiles.js` | label projectile.c:60 (in project) | `projnoacc` `projhitins` `projhit` `projhitcont` `nospcrumble` `projdestroy` `projoffscr` `atomrocket` `atomdest` `noelecatom` `elecatom` `noelecatom2` `notreasatom` `projhital` `causeexplo` `causeexplonopyro` `causeexplobullet` `projsplittab` `projsplit` `loop76` `rocketbursttab` `rocketsplit` `rocketburst` `loop77` `rocketpair` |  |
| `makeproj` | 8745-8984 | BL | `projectiles.js` | `makeproj` projectile.c:259 | `loop42` `loop43` `foundmakeproj` `loop45` |  |
| `softmakeobj` | 8985-9139 | BL | `objects.js` | `softmakeobj` alien.c:1850 | `softloop` |  |
| `makeobj` | 9140-9359 | BL | `objects.js` | `makeobj` alien.c:1874 | `loop52` `loop53` `foundmakeal` |  |
| `seestars` | 9360-9774 | BL | `player.js` | `seestars` player.c:286 | `elecsound` |  |
| `seeifdead` | 9775-9959 | BL | `player.js` | `seeifdead` player.c:315 |  |  |
| `wipearea` | 9960-10089 | BL | `hud.js` | - | `wipetest` |  |
| `wipearearead` | 10090-10219 | BL | `hud.js` | - | `wipetest2` |  |
| `scorewipe` | 10220-10264 | BL | `hud.js` | `scorewipe` vdu.c:487 |  |  |
| `scorewiperead` | 10265-10309 | BL | `hud.js` | `scorewiperead` vdu.c:502 |  |  |
| `showscore` | 10310-10509 | BL | `hud.js` | `showscore` vdu.c:515 | `score10mil` `loop36` `scoreskip` |  |
| `scoreadd` | 10510-10759 | BL | `hud.js` | `scoreadd` player.c:1128 | `loop37` `scoreaddskip` `loop38` |  |
| `showstrength` | 10760-11364 | BL | `hud.js` | `showstrength` vdu.c:434 | `nolager` `loop31` `loop32` `writeblue` `loop35` `loop34` `writemaskedlife` `loop33` | #10: red part is noise from `lifeseed1` every frame, grey part from `lifeseed2` every third frame (D2:10760-11210); SDL scrolls two bitmaps. |
| `fuelairproc` | 11365-11729 | BL | `explosions.js` | `fuelairproc` maze.c:80 | `loop22` `skipfuelair` `fuelprocdone` `noobject` |  |
| `explogonopyro` | 11730-11754 | BL | `explosions.js` | `explogonopyro` alien.c:1711 |  |  |
| `explogonopyroquiet` | 11755-11779 | BL | `explosions.js` | `explogonopyroquiet` alien.c:1716 |  |  |
| `explogoquiet` | 11780-11809 | BL | `explosions.js` | `explogoquiet` alien.c:1721 |  |  |
| `explogomaybe` | 11810-11864 | BL | `explosions.js` | `explogomaybe` alien.c:1727 |  | Random site (rnseed). |
| `explogo` | 11865-11894 | BL | `explosions.js` | `explogo` alien.c:1733 |  |  |
| `explocreate` | 11895-12049 | BL | `explosions.js` | `explocreate` alien.c:1739 | `noexplosound` |  |
| `explocreatequiet` | 12050-12124 | BL | `explosions.js` | `explocreatequiet` alien.c:1758 | `noobjectins` |  |
| `embercreate` | 12125-12199 | BL | `explosions.js` | `embercreate` alien.c:1772 |  |  |
| `atomexplogo` | 12200-12469 | BL | `explosions.js` | `atomexplogo` alien.c:1780 | `noatomsound` |  |
| `screenwakeup` | 12470-12599 | BL | `wakeup.js` | `screenwakeup` maze.c:598 | `loopa4` |  |
| `linecheck` | 12600-12664 | BL | `wakeup.js` | `linecheck` maze.c:609 | `loopa3` |  |
| `wakeupal` | 12665-12809 | BL | `wakeup.js` | `wakeupal` maze.c:620 |  |  |
| `boxcheck` | 12810-12914 | BL | `wakeup.js` | `boxcheck` maze.c:632 | `loop80` `wakeinsert` `badalmarker` |  |
| `dowakeup` | 12915-13059 | BL | `wakeup.js` | `dowakeup` player.c:662 | `savevalid` |  |
| `saveal` | 13060-13304 | BL | `objects.js` | `saveal` asylum.c:228 | `sl8` | #20: saves up to 78 objects (32 bytes each after the 4-byte magic and 24 bytes of player state, `savearealen` &9C0); the end marker can land one word past the area (unused memory). SDL's pre-2007 `continue` stopped at the first empty slot; 0.3.2 matches D2. |
| `procsaveal` | 13305-13389 | BL | `objects.js` | label alien.c:1804 (in save_alents) |  | #20: skips `Explo`, `Scoreobj`, `Flyingbonus`, `Dyingbonus`; stops saving when the area is full. |
| `restoreal` | 13390-13534 | BL | `objects.js` | `restoreal` asylum.c:234 | `sl1` `restored` |  |
| `moval` | 13535-13789 | BL | `objects.js` | `moval` alien.c:85 | `l8` |  |
| `procal` | 13790-14119 | BL | `objects.js` | `procal` alien.c:109 | `noaloffscr` `aljumptab` `t` |  |
| `aljerr` | 14120-14179 | jump table | `aliens.js` | label alien.c:161 (in procal) | `aloffscr` | Entry 0 of the alien jump table (type 0 never runs); its absolute address is the one position-dependent word of the GameCode. |
| `alienwander` | 14180-14319 | BL | `aliens.js` | `alienwander` alien.c:165 | `almightjumpins` | Random site (read-only reuse of `rnseed`). |
| `jumpyalwander` | 14320-14359 | BL | `aliens.js` | `jumpyalwander` alien.c:181 |  |  |
| `alienwanderfly` | 14360-14444 | BL | `aliens.js` | `alienwanderfly` alien.c:189 |  | Random site (read-only reuse of `rnseed`). |
| `alienwandernojump` | 14445-14974 | BL | `aliens.js` | `alienwandernojump` alien.c:197 | `alienstopped` `alienstoppedfly` `flyup` `flyupdown` `almightjump` `alpossjump` `almightwelljump` | Random sites: 5 draws in D2, none in the same-named SDL function (SDL draws in `almightjump`, `alpossjump`, `almightwelljump`). |
| `alientestplat` | 14975-15024 | BL | `aliens.js` | `alientestplat` alien.c:255 |  |  |
| `decoration` | 15025-15269 | jump table | `aliens.js` | `decoration` alien.c:261 | `contracting` |  |
| `extender` | 15270-15649 | jump table | `aliens.js` | `extender` alien.c:273 | `nostopextend` |  |
| `alien1` | 15650-16044 | jump table | `aliens.js` | `alien1` alien.c:321 |  |  |
| `alien2` | 16045-16429 | jump table | `aliens.js` | `alien2` alien.c:350 |  |  |
| `alien3` | 16430-16834 | jump table | `aliens.js` | `alien3` alien.c:380 |  |  |
| `alien4` | 16835-17454 | jump table | `aliens.js` | `alien4` alien.c:410 | `loop81` |  |
| `alien5` | 17455-18074 | jump table | `aliens.js` | `alien5` alien.c:456 | `loop83` |  |
| `alien6` | 18075-18749 | jump table | `aliens.js` | `alien6` alien.c:501 | `loop85` `alspintab` |  |
| `alspinfire` | 18750-19079 | BL | `aliens.js` | `alspinfire` alien.c:546 | `loop82` `nospinzapsound` | #32: volume = `&7F - (dx + dy)` in 8.8 units, no scaling and no absolute value (`MOVMI R0,R0` is a no-op), stored as a byte by `bidforsound`. Follow D2 literally; SDL uses `abs()`. |
| `alspinpowerfire` | 19080-19384 | BL | `aliens.js` | `alspinpowerfire` alien.c:567 | `loop84` `nopowerzapsound` | #32: same volume formula as `alspinfire`. |
| `alien7` | 19385-19804 | jump table | `aliens.js` | `alien7` alien.c:588 |  |  |
| `alien8` | 19805-20224 | jump table | `aliens.js` | `alien8` alien.c:620 |  |  |
| `alien9` | 20225-20634 | jump table | `aliens.js` | `alien9` alien.c:652 |  |  |
| `alien10` | 20635-21044 | jump table | `aliens.js` | `alien10` alien.c:683 |  |  |
| `alien11` | 21045-21439 | jump table | `aliens.js` | `alien11` alien.c:714 |  |  |
| `alien12` | 21440-21889 | jump table | `aliens.js` | `alien12` alien.c:742 |  |  |
| `alien13` | 21890-22274 | jump table | `aliens.js` | `alien13` alien.c:775 |  |  |
| `alien14` | 22275-22649 | jump table | `aliens.js` | `alien14` alien.c:802 |  |  |
| `hamsterspecial` | 22650-22809 | BL | `aliens.js` | `hamsterspecial` alien.c:830 | `alkill` |  |
| `alshoot` | 22810-23024 | BL | `aliens.js` | `alshoot` alien.c:844 | `noshootsound` |  |
| `alshootfast` | 23025-23404 | BL | `aliens.js` | `alshootfast` alien.c:859 | `alshootnutter` |  |
| `alshootnutterplus` | 23405-23574 | BL | `aliens.js` | `alshootnutterplus` alien.c:886 |  |  |
| `alshootnuttermental` | 23575-23774 | BL | `aliens.js` | `alshootnuttermental` alien.c:899 |  |  |
| `alshootmental` | 23775-23974 | BL | `aliens.js` | `alshootmental` alien.c:921 |  |  |
| `alsleep` | 23975-24059 | BL | `aliens.js` | `alsleep` alien.c:935 |  |  |
| `explo` | 24060-24309 | jump table | `aliens.js` | `explo` alien.c:944 | `exploins` |  |
| `booby` | 24310-24619 | jump table | `aliens.js` | `booby` alien.c:969 | `noboobybomb` `noboobybooby` | #13: bomb-or-target range is 64-94 (`CMP #targethighlim / BLT`, D2:24330-24345); SDL includes 95. #18: booby range 76-79 inclusive (D2:24390-24405), which is what SDL's 2008 fix restored. |
| `ember` | 24620-24944 | jump table | `aliens.js` | `ember` alien.c:993 | `noemberbomb` `noembergas` | #18: plain-bomb range is 64-78 (`CMP #bombhighlim / BLT`, D2:24640-24655); SDL 0.3.2 makes `block_bomb` inclusive everywhere, so here it differs from D2. |
| `flyingbonus` | 24945-25639 | jump table | `aliens.js` | `flyingbonus` alien.c:1036 | `flyingskip` `flyingvertskip` `flyingnoslow` |  |
| `bonusdowngrade` | 25640-25679 | BL | `aliens.js` | label alien.c:1099 (in flyingbonus) |  |  |
| `dyingbonus` | 25680-26174 | jump table | `aliens.js` | `dyingbonus` alien.c:1113 | `nodyingtop` `nodyingbot` |  |
| `scoreobj` | 26175-26344 | jump table | `aliens.js` | `scoreobj` alien.c:1124 |  |  |
| `plat1` | 26345-26444 | jump table | `platforms.js` | `plat1` alien.c:1139 |  |  |
| `plat2` | 26445-26544 | jump table | `platforms.js` | `plat2` alien.c:1152 |  |  |
| `plat3` | 26545-26634 | jump table | `platforms.js` | `plat3` alien.c:1164 |  |  |
| `plat4` | 26635-26759 | jump table | `platforms.js` | `plat4` alien.c:1176 |  |  |
| `plat5` | 26760-27019 | jump table | `platforms.js` | `plat5` alien.c:1188 | `platlandins` `platins` `aldone` |  |
| `colchadd` | 27020-27119 | BL | `collision.js` | `colchadd` alien.c:1239 |  |  |
| `bulcolchadd` | 27120-27214 | BL | `collision.js` | `bulcolchadd` alien.c:1250 |  |  |
| `bulcolchaddshort` | 27215-27489 | BL | `collision.js` | `bulcolchaddshort` alien.c:1259 | `platland` `plattoexplo` `deleteobj` |  |
| `blowup` | 27490-27779 | BL | `player.js` | `blowup` alien.c:1292 | `emberbooby` `emberbomb` `normbomb` `normbombsurvive` `normbombins` `fuelbomb` |  |
| `plcolcheck` | 27780-27964 | BL | `player.js` | `plcolcheck` player.c:1055 | `settestal` |  |
| `dvcheck` | 27965-28104 | BL | `player.js` | `dvcheck` alien.c:1676 |  |  |
| `dotelep` | 28105-28244 | BL | `player.js` | label player.c:180 (in playerplot) | `snuffhandler` |  |
| `playerplot` | 28245-29584 | BL | `player.js` | `playerplot` player.c:155 | `telepskip` `nofunnyface` `plotface` `plotskelins` `playerplotins` `plotskel` `plotarms` `plotmpmg` `plotmpmgblam` `plotrocket` `plotrocketblam` |  |
| `bonusplot` | 29585-29914 | BL | `bonus.js` | `bonusplot` player.c:1205 |  |  |
| `nosecond` | 29915-29984 | BL | `bonus.js` | label vdu.c:425 (in plotbonus) |  |  |
| `nothird` | 29985-30204 | BL | `bonus.js` | label vdu.c:429 (in plotbonus) | `bonusbonus` `loop90` `foundmarker` |  |
| `bonusreset` | 30205-30449 | BL | `bonus.js` | `bonusreset` player.c:1231 | `loop91` `foundresetmarker` `normreset` |  |
| `zonecheatread` | 30450-30524 | BL | `input.js` | `zonecheatread` keyboard.c:146 |  |  |
| `cheatread` | 30525-30739 | BL | `input.js` | `cheatread` keyboard.c:154 | `nostickmes` `nostickerr` |  |
| `keyread` | 30740-31214 | BL | `input.js` | `keyread` keyboard.c:163 | `nojoystick` |  |
| `plmove` | 31215-33124 | BL | `player.js` | `plmove` player.c:398 | `cheatins` `fakecolch` `fakeins` `jumpins` `nofall` `nofallins` `fallins` `noplatrebuild` `nohidplat` `fallinscont` `notelep` `notelepcont1` `notelepcont2` `shutloop` `plattoins` `doextendfromleft` `doextendfromright` | M2b (ARM2 oracle against SDL): the jump speed is `MVNLE R0,#19<<7` = -2433 and `MVNGT R0,R0,LSL #3` = -(x<<3)-1 (D2:32045-32055), one's complement, not SDL's -(19<<7) = -2432; the speed limits use `MVNLT` too (-(15<<8)-1, D2:31545, 31565; -(1<<12)-1, D2:31670). After `colcheck` the move uses the registers it returns (D2:31600-31700) and `hvec` in memory keeps the speed from before the collision; SDL copies the collision result back into `hvec` (player.c:435). Follow D2 in both. |
| `windcheck` | 33125-33229 | BL | `player.js` | `windcheck` player.c:580 |  |  |
| `seeifwind` | 33230-33334 | BL | `player.js` | `seeifwind` maze.c:210 |  |  |
| `plattoobj` | 33335-33344 | BL | `player.js` | `plattoobj` alien.c:1201 |  |  |
| `plattoobjins` | 33345-33529 | BL | `player.js` | `plattoobjins` alien.c:1206 | `plplattoobj` |  |
| `crumblecheck` | 33530-33619 | BL | `player.js` | `crumblecheck` maze.c:233 |  |  |
| `telep` | 33620-34129 | BL | `player.js` | `telep` player.c:675 | `normtelep` `loop62` `telepfound` `telepoffleft` `telepoffright` |  |
| `playerfire` | 34130-34994 | BL | `player.js` | `playerfire` player.c:701 | `goblam` `loopa0` `rocketblam` `loopa1` |  |
| `dofire` | 34995-35554 | BL | `player.js` | `dofire` player.c:801 | `firempmg` `blamfire` `firerocket` |  |
| `launchrocket` | 35555-35954 | BL | `player.js` | `launchrocket` player.c:857 |  |  |
| `getarms` | 35955-35979 | BL | `player.js` | `getarms` player.c:902 |  |  |
| `getrocket` | 35980-36044 | BL | `player.js` | `getrocket` player.c:908 |  |  |
| `getmpmg` | 36045-36109 | BL | `player.js` | `getmpmg` player.c:916 |  |  |
| `bulcolcheck` | 36110-36229 | BL | `collision.js` | `bulcolcheck` alien.c:1307 | `bulcolchins` `bl10` `bullethit` `bulcolched` |  |
| `colcheck` | 36230-36579 | BL | `collision.js` | `colcheck` alien.c:1331 | `l10` `colchins` `nolimr2` |  |
| `limr2` | 36580-37394 | BL | `collision.js` | label alien.c:1386 (in colcheck) | `rise` `platmaxspeedins` `dontrise` `platfall` `platonhead` `platdestroy` `platsandwich` `platmaxspeed` `platstop` `platexplo` |  |
| `platfire` | 37395-37499 | BL | `platforms.js` | `platfire` alien.c:1491 | `platfireskip` |  |
| `platsurefire` | 37500-37629 | BL | `platforms.js` | `platsurefire` alien.c:1503 | `colchcon` `colched` |  |
| `headonroof` | 37630-37819 | BL | `platforms.js` | `headonroof` alien.c:1516 | `skipalrandload` `skipalrand` |  |
| `alheadcheck` | 37820-37919 | BL | `collision.js` | `alheadcheck` alien.c:1538 |  |  |
| `albcheck` | 37920-38539 | BL | `collision.js` | `albcheck` alien.c:1546 | `alshort` `albcheckins` |  |
| `bcheck` | 38540-38914 | BL | `player.js` | `bcheck` player.c:330 |  | #19: no return value from `fallinggap`; `short` is taken only when `ytemp AND &F00` = &F00 (D2:38730-38735). SDL's three-way test on a return value (and the 2007 `-1` case) has no D2 counterpart. |
| `fallinggap` | 38915-39489 | BL | `player.js` | `fallinggap` alien.c:1613 | `stopfall` `stopfalldown` `stopfallup` `short` `bcheckins` | #19: acts only through `noup`/`nodown` (they change R3, the vertical speed, and set `uphit`/`downhit`); returns nothing. |
| `noleft` | 39490-39524 | BL | `player.js` | `noleft` alien.c:1595 |  |  |
| `noright` | 39525-39564 | BL | `player.js` | `noright` alien.c:1604 |  |  |
| `nodown` | 39565-39639 | BL | `player.js` | `nodown` alien.c:1646 | `nodownrel` |  |
| `nodownifplat` | 39640-39704 | BL | `player.js` | `nodownifplat` alien.c:1657 |  |  |
| `noup` | 39705-39759 | BL | `player.js` | `noup` alien.c:1669 |  |  |
| `translate` | 39760-39814 | BL | `board.js` | `translate` maze.c:240 |  |  |
| `backtranslate` | 39815-40019 | BL | `board.js` | `backtranslate` maze.c:250 | `deadbonuscheck` |  |
| `bonuscheck` | 40020-40174 | BL | `bonus.js` | `bonuscheck` player.c:950 |  |  |
| `weaponcheck` | 40175-40794 | BL | `player.js` | `weaponcheck` player.c:1067 | `weapmestab` `r` | #12 (D2:40650-40690): the message pointer in `weapmestab` is zeroed after the message is shown, and the table lives in the code, so each weapon message appears once per session (until the game is reloaded). SDL shows it every time. |
| `m1` | 40795-40804 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `m2` | 40805-40814 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `m3` | 40815-40824 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `m4` | 40825-40834 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `m5` | 40835-40844 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `m6` | 40845-40854 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `m7` | 40855-40864 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `m8` | 40865-40874 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `m9` | 40875-40884 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `m10` | 40885-40894 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `m11` | 40895-40904 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `m12` | 40905-40914 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `m13` | 40915-40924 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `m14` | 40925-40934 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `m15` | 40935-40944 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `m16` | 40945-40989 | jump table | `player.js` | - |  | Weapon message record (FNmessage data reached through `weapmestab`), not code. |
| `plbombcheck` | 40990-41064 | BL | `board.js` | `plbombcheck` maze.c:284 | `nopltarg` |  |
| `bombcheck` | 41065-41149 | BL | `board.js` | `bombcheck` maze.c:294 |  | #18: bomb range 64-79 inclusive (`CMP #bombhighlim / MOVGT`, D2:41090-41095). |
| `atombomb` | 41150-41439 | BL | `board.js` | `atombomb` maze.c:305 | `atomabandon` |  |
| `procatom` | 41440-41744 | BL | `board.js` | `procatom` maze.c:331 | `noatomtarget` `fuelairbomb` |  |
| `normalbomb` | 41745-42064 | BL | `board.js` | `normalbomb` maze.c:361 | `boobyvectab` `boobybomb` |  |
| `bonusobjgot` | 42065-42294 | BL | `bonus.js` | `bonusobjgot` alien.c:1025 |  |  |
| `deadbonuslim` | 42295-42329 | BL | `bonus.js` | `deadbonuslim` maze.c:407 |  |  |
| `bonuslim` | 42330-42609 | BL | `bonus.js` | `bonuslim` maze.c:387 | `noneuron` `bonuslimcont` `bonusgot` |  |
| `addbonus` | 42610-42799 | BL | `bonus.js` | - | `reincarnatemes` |  |
| `sortbonus` | 42800-42979 | BL | `bonus.js` | `sortbonus` player.c:993 | `advancebonus` `sortreplot` |  |
| `bonusstrength` | 42980-43099 | BL | `bonus.js` | label player.c:997 (in sortbonus) | `bonus1mes` `bonus2mes` `bonus3mes` `bonus4mes` `bonus5mes` `bonus10mes` |  |
| `bonusnumb` | 43100-43469 | BL | `bonus.js` | `bonusnumb` player.c:1028 | `loopc3` `megabonus` | #11: score-object variation is random in D2 (`rnseed`); SDL uses `(r6+1)&3`. |
| `bonus1` | 43470-44049 | BL | `bonus.js` | `bonus1` asylum.c:242 | `bonus2` `bonus3` `bonus4` `bonus5` `bonus10` `electrocute` |  |
| `destroy` | 44050-44269 | BL | `board.js` | `destroy` maze.c:473 | `noshootbonus` |  |
| `shoottarget` | 44270-44589 | BL | `board.js` | `shoottarget` maze.c:549 | `shoottargetins` `noshoottarget` `crumble` `nocrumble` |  |
| `elecdestroy` | 44590-44654 | BL | `board.js` | `elecdestroy` maze.c:564 |  |  |
| `eleccheck` | 44655-44724 | BL | `board.js` | `eleccheck` maze.c:572 |  |  |
| `elecdelete` | 44725-44794 | BL | `board.js` | `elecdelete` maze.c:582 | `loop78` |  |
| `deletetwin` | 44795-44839 | BL | `board.js` | `deletetwin` maze.c:591 |  | #21: picks the twin by the parity of the tile value and clears both (D2:44795-44830), as SDL's 2007 fix does. |
| `deletepoint` | 44840-44894 | BL | `board.js` | `deletepoint` player.c:591 | `delloop` |  |
| `dodeletepoint` | 44895-45179 | BL | `board.js` | label player.c:596 (in deletepoint) |  |  |
| `mazeplot` | 45180-45914 | BL | `render.js` | `mazeplot` vdu.c:303 | `l2` `l1` `noanimate` `skip1` `ins1` `ins2` `skip2` `backtab` | #14: block-0 test is D2's own; SDL's widening to blocks 8-11 (`draw_block`, maze.c:705) is not carried over. Random site (rnseed). |
| `backdrop` | 45915-46649 | BL | `render.js` | `backdrop` vdu.c:363 | `l7` `l4` `modpos` `escapemes` |  |
| `escapehandler` | 46650-46964 | BL | `game.js` | `escapehandler` menus.c:31 | `loopb8` `esctextstop` |  |
| `loselife` | 46965-46989 | BL | `game.js` | `loselife` player.c:930 |  |  |
| `rejoin` | 46990-47024 | BL | `game.js` | `rejoin` menus.c:78 |  |  |
| `adjustopt` | 47025-47049 | BL | `game.js` | `adjustopt` menus.c:84 |  |  |
| `copyscreen` | 47050-47119 | BL | `render.js` | - | `loop30` |  |
| `setfullclip` | 47120-47159 | BL | `render.js` | - |  |  |
| `writeclip` | 47160-47199 | BL | `render.js` | `writeclip` vdu.c:548 |  |  |
| `releaseclip` | 47200-47264 | BL | `render.js` | `releaseclip` vdu.c:554 | `cliptab` |  |
| `restartplayer` | 47265-47494 | BL | `game.js` | `restartplayer` player.c:1248 | `completemes` `completedgamemes` `completedzone` |  |
| `findplayer` | 47495-47634 | BL | `game.js` | `findplayer` maze.c:645 | `loop60` |  |
| `showgamescreen` | 47635-47684 | BL | `render.js` | `showgamescreen` vdu.c:582 |  |  |
| `showlives` | 47685-47804 | BL | `render.js` | `showlives` player.c:1297 |  |  |
| `showchatscreen` | 47805-47839 | BL | `render.js` | `showchatscreen` vdu.c:601 |  |  |
| `showchatscores` | 47840-47874 | BL | `render.js` | `showchatscores` vdu.c:618 |  |  |
| `decomptonot` | 47875-47899 | BL | `render.js` | - |  |  |
| `decomp` | 47900-48089 | BL | `render.js` | `decomp` vdu.c:706 | `decompins` `loopb4` `decompdone` `pattern` `loopb5` `sequence` `loopb6` |  |
| `clearkeybuf` | 48090-48174 | BL | `input.js` | `clearkeybuf` vdu.c:566 | `clearkbloop` `clearkbloop2` |  |
| `setdefaults` | 48175-48364 | BL | `menus.js` | `setdefaults` asylum.c:250 | `keydefs` `keydefs2` |  |
| `soundupdate` | 48365-48709 | BL | `menus.js` | `soundupdate` asylum.c:275 | `sptunenorm` `sptunehq` `soundkill` `optionsmes` |  |
| `options` | 48710-50354 | BL | `menus.js` | - | `optionins` `optionexit` `dosaveconf` `getzonemes` `getzone` `idnowaymes` `testid` `choosecontrolmes` `choosecontrol` `keyleftmes` `keyrightmes` `keyupmes` `keydownmes` `keyfiremes` `choosekeys` `choosestickmes` `choosestickmes2` `choosestick` `tunegamemes` `tunegame` `tunesoundmes` `tunesound` `tunesoundloop` `tunesoundins` |  |
| `soundfillin` | 50355-51404 | BL | `menus.js` | `soundfillin` menus.c:305 | `tunevolumemes` `tunevolume` `tunevolumeloop` `maketestsound` `tunespeedmes` `tunespeed` `tunespeedloop` |  |
| `selectkey` | 51405-51589 | BL | `menus.js` | `selectkey` menus.c:454 | `choosekeyloop` `chooseescape` |  |
| `readopt` | 51590-51999 | BL | `menus.js` | `readopt` menus.c:477 | `keyloop` `nooptstick` `optexit` `optescape` `optfire` `preludemes` `preludemes2` |  |
| `prelude` | 52000-52359 | BL | `menus.js` | `prelude` menus.c:514 | `loope0` `preludetextstop` `endprelude` |  |
| `gocheat` | 52360-52499 | BL | `menus.js` | label menus.c:561 (in prelude) | `extendstring` `buf` |  |
| `checkifarm3` | 52500-52549 | BL | `files.js` | `checkifarm3` asylum.c:341 |  |  |
| `checkifextend` | 52550-52614 | BL | `files.js` | `checkifextend` asylum.c:348 |  |  |
| `permitid` | 52615-52724 | BL | `files.js` | `permitid` asylum.c:800 | `idpermitpath` `idpermitstring` | Writes the Idpermit file; in the browser a `localStorage` key. |
| `loadconfig` | 52725-52849 | BL | `files.js` | `loadconfig` asylum.c:666 | `findoutid` | Shipped code: with no config file it returns at once and does not look for the Idpermit file (d2-shipped-patch.json); the final D2 and SDL always look. |
| `saveconfig` | 52850-53509 | BL | `files.js` | `saveconfig` asylum.c:717 | `gamescreenpath` `chatscreenpath` `blokepath` `boardpath` `blockpath` `backpath` `neuronbackpath` `neuronpath` `neuronnumber` `explopath` `charpath` `alienpath` `configname` `resourcepath` `extendpath` `idpath` `psychepath` `egopath` `egomusic1path` `egomusic2path` `psychemusic1path` `psychemusic2path` `idmusic1path` `idmusic2path` `mainmusicpath` `deathmusicpath` |  |
| `getfiles` | 53510-53554 | BL | `files.js` | `getfiles` asylum.c:522 |  |  |
| `getvitalfiles` | 53555-53649 | BL | `files.js` | `getvitalfiles` asylum.c:533 |  |  |
| `getmusicfiles` | 53650-53719 | BL | `files.js` | `getmusicfiles` asylum.c:544 |  |  |
| `getgamefiles` | 53720-53854 | BL | `files.js` | `getgamefiles` asylum.c:552 | `load1` `load2` `load3` |  |
| `getlevelfiles` | 53855-54199 | BL | `files.js` | `getlevelfiles` asylum.c:586 | `load4` `load5` `load6` `load7` |  |
| `retrievebackdrop` | 54200-54274 | BL | `files.js` | `retrievebackdrop` asylum.c:627 | `load10` |  |
| `getneuronfiles` | 54275-54469 | BL | `files.js` | `getneuronfiles` asylum.c:636 | `load8` `neuronloadloop` `load9` |  |
| `noneuronshere` | 54470-54509 | BL | `files.js` | label asylum.c:647 (in getneuronfiles) |  |  |
| `loadvitalfile` | 54510-54644 | BL | `files.js` | `loadvitalfile` file.c:136 |  |  |
| `loadhammered` | 54645-54984 | BL | `files.js` | `loadhammered` file.c:150 | `loadfile` `egosave` `psychesave` `idsave` `extendedsave` |  |
| `savescores` | 54985-55104 | BL | `files.js` | `savescores` file.c:264 |  |  |
| `loadscores` | 55105-55414 | BL | `files.js` | `loadscores` file.c:276 | `setdefaultscores` `loopd4` `loopd5` `defscore` `fatalfile` `fatalmes` `loadingmes` |  |
| `showloading` | 55415-55779 | BL | `files.js` | `showloading` menus.c:578 | `filenotmes` `filenotthere` `filesysmes` `filesyserror` `badloadmes` `badload` `badlevelloadmes` |  |
| `badlevelload` | 55780-55974 | BL | `files.js` | `badlevelload` menus.c:618 | `nomemorymes` `nomemory` |  |
| `filelength` | 55975-56079 | BL | `files.js` | `filelength` file.c:291 | `fileerror` `errortext` |  |
| `showerror` | 56080-56194 | BL | `files.js` | `showerror` menus.c:639 | `errortextok` |  |
| `showerrorok` | 56195-56289 | BL | `files.js` | `showerrorok` menus.c:649 |  |  |
| `errorwait` | 56290-56414 | BL | `files.js` | `errorwait` menus.c:659 | `loopb9` |  |
| `waitover` | 56415-56504 | BL | `files.js` | label menus.c:668 (in errorwait) | `insertdiscmes` `discnameadr` |  |
| `writediscname` | 56505-56719 | BL | `files.js` | - | `loopc2` `writediscskip` `insertdisc` `insertdiscagain` `hta` |  |
| `errorhandler` | 56720-56794 | jump table | `platform.js` | `errorhandler` asylum.c:357 |  | RISC OS error handler: not ported. |
| `exithandler` | 56795-56814 | jump table | `platform.js` | `exithandler` asylum.c:363 |  | RISC OS exit handler: not ported. |
| `upcallhandler` | 56815-56879 | jump table | `platform.js` | - | `noexitupcall` | RISC OS upcall handler: not ported. |
| `gethandlers` | 56880-57004 | BL | `platform.js` | - | `loopc0` |  |
| `losehandlers` | 57005-57164 | BL | `platform.js` | `losehandlers` asylum.c:369 | `loopc1` `handlertab` |  |
| `buffer` | 57165-57209 | jump table | `platform.js` | - |  | Data reached through a table entry, not code. |
| `loadzone` | 57210-57419 | BL | `game.js` | `loadzone` asylum.c:374 | `enterneuron` `exitneuron` `highscorepress` |  |
| `showhighscore` | 57420-57509 | BL | `menus.js` | `showhighscore` menus.c:688 |  | #26: in the shipped code, called after every game that does not complete the zone and after a completed zone. |
| `updatehst` | 57510-57979 | BL | `menus.js` | `updatehst` menus.c:700 | `loopd1` `lessthan` `loopd7` `noshiftscore` `loopda` `scorekeyloop` `scoreexit` `notontable` |  |
| `comparescore` | 57980-58139 | BL | `menus.js` | `comparescore` menus.c:769 | `loopd0` `compnext` `scoreless` `scoregreater` `hstmes` |  |
| `showhst` | 58140-58364 | BL | `menus.js` | `showhst` menus.c:784 | `showhstloop` `showhstnewline` |  |
| `setup` | 58365-58479 | BL | `game.js` | `setup` asylum.c:421 |  |  |
| `wipesoundtab` | 58480-58594 | BL | `game.js` | `wipesoundtab` asylum.c:439 | `loop51` `soundkillloop` |  |
| `wipetexttab` | 58595-58654 | BL | `game.js` | `wipetexttab` vdu.c:255 | `loopa5` |  |
| `initprojtab` | 58655-58719 | BL | `game.js` | `initprojtab` projectile.c:295 | `loop44` |  |
| `initbultab` | 58720-58789 | BL | `game.js` | `initbultab` bullet.c:247 | `loop74` | M2b: stores `projno` (32) as the bullet table's entry count, not `bulno` (64) (D2:58735), so `makebul` uses only 32 bullet slots although the storage holds 64. SDL uses 64. Follow D2 (decision D2: literal quirks stay). |
| `initweapon` | 58790-58874 | BL | `game.js` | `initweapon` player.c:1041 |  |  |
| `prepfueltab` | 58875-58944 | BL | `game.js` | `prepfueltab` maze.c:128 |  |  |
| `scorezero` | 58945-59004 | BL | `game.js` | `scorezero` player.c:1302 |  |  |
| `wipealtab` | 59005-59069 | BL | `game.js` | `wipealtab` alien.c:1687 | `l9` |  |
| `boardreg` | 59070-59159 | BL | `game.js` | `boardreg` maze.c:686 |  |  |
| `backprep` | 59160-59224 | BL | `render.js` | `backprep` vdu.c:817 |  |  |
| `backexec` | 59225-59309 | BL | `render.js` | - | `l6` `l5` |  |
| `shiftblock` | 59310-59364 | BL | `render.js` | - | `sbloop` |  |
| `prepstrength` | 59365-59409 | BL | `render.js` | `prepstrength` player.c:924 |  |  |
| `screensave` | 59410-59499 | BL | `game.js` | `screensave` asylum.c:450 | `savecommand` `savecommand2` |  |
| `getvars` | 59500-59599 | BL | `game.js` | `getvars` player.c:1317 | `initvars` |  |
| `vduread` | 59600-59689 | BL | `game.js` | `vduread` vdu.c:767 | `vdublock` |  |
| `getstrengthtab` | 59690-59779 | BL | `game.js` | - | `strengthcol` | `strengthcol` bytes come from `RND` at assembly time: take the 72 shipped bytes from the GameCode (`evidence/m1/d2-vs-gamecode`), not a new random fill. |
| `addtabinit` | 59780-59844 | BL | `game.js` | - | `addtab` |  |
| `initrockettab` | 59845-60415 | BL | `game.js` | `initrockettab` player.c:273 | `rockettab` `madr` | #17: take the table from the GameCode bytes (D2 computes it with BASIC's 5-byte floats). |
<!-- END ROUTINE TABLE -->

## 5. Data taken from the GameCode, not recomputed

| Data | D2 | Why from the GameCode |
|---|---|---|
| `strengthcol` (2 × 36 bytes) | 59690-59765, `EQUB &12+RND(5)`, `EQUB RND(4)-1` | random at assembly time; the shipped bytes are recorded in `evidence/m1/d2-vs-gamecode/d2-vs-gamecode.json` (`rnd.shipped`) |
| sine and cosine tables | 6100, 8080, 8355, 18710, `rockettab` 59915 | BASIC V evaluated them with 5-byte floats; 6 words differ from an IEEE computation (`floatPrecision` in the same file) |
| `addtab` (powers of ten) and message records | 60290-60325, `FNmessage` | identical either way; read from the GameCode with the rest for one source of truth |

The GameCode is public domain with the rest of archive A (`docs/m0/LICENSE-AUDIT.md`).

## 6. Random numbers

43 sites read a seed: 33 update it with one of 15 different steps, 10 reuse its current value. The table of every site, with
its routine, its exact step and how the value is used, is the generator tool `tools/m1/d2-random.mjs`. Each site keeps its own variant in
JS. The starting values of `rnseed`, `lifeseed1` and `lifeseed2` are not set by the game. Decision D3: fixed values in
tests, values from the clock in play.

## 7. Not ported

- Module internals (Blitz, FastSpr, BodgeMusic, Stasis): re-created from their use (screen banks and vsync waits,
  sprite plotting and clipping, the music sequencer, sample playback with pitch and volume slides).
- RISC OS handlers (`errorhandler`, `exithandler`, `upcallhandler`, `gethandlers`, `losehandlers`), `checkifarm3`
  (the browser always takes the gear-change speed), `screensave`, file-system and memory management.
- Every SDL and fork change that is not in D2 as shipped.

> Added after M5: `public/src/engine/i18n.js` is a layer of this port with no counterpart in the original (Italian text for the messages; English untouched).
