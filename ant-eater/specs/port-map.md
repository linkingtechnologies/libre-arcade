# Port map

Verification level **1** (executable oracle), with the qualification at the end.

## Routines

| Original (source) | Port |
|---|---|
| `BEGIN`, `THISAGAIN` (dspant) | `game.js` `begin()` |
| `NEXTANT`, `MAINLOOP`, `PAUSE` | `game.js` `nextAnt()` |
| `SETUP`, `STWAIT` ... `STFLOLOOP` | `setup()` |
| `ANTMOVE`, `AMSCAN` | `antmove()` |
| `AMLOOK`, `NOMOVE`, `AMCHANGE`, `AMSUB` | `amlook()`, `nomove()`, `amchange()`, `amsub()` |
| `MNDELAY` | `mndelay()`, as a number of processor cycles |
| `SCRNCAL`, `PLOT`, `FIND` | `scrncal()`, `plot()`, `find()` |
| `CUBESCAN`, `CUBEMOVE`, `CUBEDROP`, `SETDONE` | `cubescan()`, `cubemove()`, `cubedrop()`, `setdone()` |
| `DEATH`, `ANTDEAD`, `OKYCONT`, `GAMEOVER`, `PLRPRINT` | `death()`, `antdead()`, `okycont()`, `gameover()`, `plrprint()` |
| `SCOREADD`, `SUPDATE`, `BONUSER`, `BONUSUP` | `scoreadd()`, `supdate()`, `bonuser()`, `bonusup()` |
| `SCHECK`, `TINKER`, `NOISE` | `scheck()`, `tinker()`, `noise()` |
| `BOARDRAW`, `CUBEWIPE`, `ANTDRAW` (bl1ant) | `boarddraw()`, `antdraw()` |
| `DLINT`, `DL2INT` (bl1ant) | `antic.js` `render()` |
| `EATDRAW`, `EATMOVE`, `EMCHANGE`, `EMCON` (bl2ant) | `eatdraw()`, `eatmove()`, `emchange()`, `emcon()` |
| `TOPMOVE`, `TMSPEC`, `DOOM` | `topmove()`, `doom()` |
| `LEFTIE`, `LFB5`, `LFEND`, `LFSUB`, `WANDER`, `WANWIN` | `leftie()`, `lfb5()`, `lfend()`, `lfsub()`, `wander()`, `wanwin()` |
| `ROCKER`, `RFALL`, `EDEATH`, `DEDEAT` (bl3ant) | `rocker()`, `rfall()`, `edeath()`, `dedeat()` |
| `EGGER`, `EGUPDATE`, `EGSPLOSION`, `AUXDELAY` | `egger()`, `egupdate()`, `egsplosion()`, `auxdelay()` |
| `TITLE`, `TITLE2`, `HDELAY`, `SCHECK`, `DEMSTART`, `PLPRINT`, `PLEVEL` (title) | `title.js` |
| `VBIROUT` (title) | `game.js` `vbirout()` |

## How a program that never returns is run

The original is one loop that waits by counting. The port's routines are generators that yield the processor time they would have used, and `machine.js` gives them a frame's worth of it sixty times a second. A `JMP` out of a routine (the original resets its stack) is a thrown `Jump`. Hardware is reached through `env`: the joystick, the trigger, the console keys, `RANDOM`, the collision registers and the sound chip.

## The oracle

`tools/atari-machine.mjs` runs the cartridge image: the 6502, the ANTIC modes the game uses with their display list interrupts, players and missiles with their collisions, the vertical blank with the system timers. `tools/record.mjs` writes down, in order:

- every read of `RANDOM` and of a collision register, and its value;
- every moment the one-second timer runs `BONUSER`;
- every write to the sound chip made by the program (the music routine's are not listed; its note is in memory);
- at each checkpoint (the top of the main loop, and the entries of setup, death, game over, level end, falling rock, explosion and the title's steps) the memory the game uses and the eight horizontal positions, and every 37th main loop pass the picture and the collision registers it raises.

`tools/replay.mjs` then runs the port with those reads and compares. The scenarios are in `tools/scenarios.mjs`: the demonstration, random players at several levels, one and two players, players that walk to the sugar, the console keys. Two of them (`finisher-*`) change memory in both machines, identically, so that levels get finished: the ants never run out, three lumps are already home and no anteater gets going.

## What is and is not compared

Compared: the game's variables, both boards, the status line, the title screen, players and missiles, the character set that changes, the display shadows, the order and values of the sound writes, and the pictures.

Not compared:

- **Time.** How many main loop passes fit in a second comes from a cycle estimate in `machine.js`; the oracle compares passes, not seconds.
- **The music's note timing**, and the counters of the display list interrupts.
- **The sound itself.** `pokey.js` is an approximation of the chip.
- **The pause** (no checkpoint is reached while paused); `test/machine.test.js` covers it.

**The qualification.** The reference is a model of the machine written for this port by the same hands, from documentation and the program's own behaviour. So level 1 holds for the program's logic; for pictures it shows that the port draws what that model draws.

## Checked against Altirra

Altirra 4.40, NTSC Atari 800 with its own replacement operating system, the cartridge image rebuilt from the disk, debugger tracepoints counting the frames at every pass of the main loop. The same pokes of level and joystick were applied to Altirra, the model and the port. Frames per pass, 600 passes:

| Case | Altirra | Model | Port |
|---|---|---|---|
| demonstration | 0.5626 | 0.5492 | 0.5609 |
| level 0, moving up | 0.5643 | 0.5492 | 0.5609 |
| level 3 | 0.4457 | 0.4357 | 0.4441 |
| level 5 | 0.3673 | 0.3589 | 0.3656 |
| level 9 | not measured | 0.2070 | 0.2104 |

The first version of the port was slower than the original by 17% at level 0 and 27% at level 5: it charged about four times too much processor time for a pass without its delay loop. The costs in `game.js` are now a fit of the model's passes, and the operating system's share of a frame in `machine.js` is set on Altirra's figures.

The long delays (title, falling rock, explosion, death, game over) were compared between model and port only, and agree to within a few frames.

**Colours.** Read from captures of Altirra's picture with its default NTSC settings and put in `palette.js`; colours that did not appear in them come from a formula fitted to those that did (about 10 levels out of 255 of error). Three dark greens of the ground are deliberately brighter than Altirra's.

## Differences from the original

- The score line's lettering is the game's title capitals, not the computer's ROM font.
- `BEGIN` clears the status line below its first row, as the object code on the disk does; the exported source does it in `SETUP`.
- Two players share the same keys, one at a time, in place of two joysticks.
- A short press of the trigger or a console key is held until the program has looked at it.
