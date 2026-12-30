# Port map

Overdose 1.00 by Matthijs Hollemans, Blitz Basic II, to JavaScript.

The source is `overdose/hihi23` in `reference/Overdose_src.lha`. Line numbers are
those printed by `node tools/dump-source.mjs`.

**Verification level 1, executable oracle**, for what is listed under "How it
was checked". The rest is a transcription of the source (level 3).

## Routines

The original waits for the video beam with `VWait`; in `public/src/game.js`
each `yield` is that wait, so a screen reads in the port as it does in the
source.

| Original | Lines | Port | Notes |
|---|---|---|---|
| `.__init` | 116-285 | `screen.js`, `new Game` | shapes, palettes, samples |
| `explode{}` | 291-312 | `Round.explode` | same order of neighbours |
| `scanbomb{}` | 314-329 | `Round.press` | the sound is an `explosion` event, which has no sample |
| `changecell{}` | 331-364 | `Round.change` | |
| `comparemaps{}` | 366-390 | `Round.matches` | |
| `blitnum{}` | 392-406 | `Game.blitNumber` | |
| `blittext{}` | 408-436 | `Game.text` | |
| `checkhiscore{}` | 438-468 | `placeScore`, `newHallOfShame` | |
| `getname{}` | 470-607 | `Game.getName`, `typeLetter` | |
| `msgframe{}` | 609-620 | `Game.messageFrame` | |
| `.initgame` | 622-629 | `Game.playGame` | |
| `.initlevel` | 631-699 | `Game.playLevel`, `new Round`, `layout` | |
| `.main` | 701-742 | `Game.playLevel`, `Round.frame` | the joystick cheat is not ported |
| `.morningafter` | 744-757 | the outcome of `Game.playLevel` | |
| `.goodbye` | 759-768 | not ported | a web page is not quit |
| `.showsmap` | 774-812 | `Round.animate`, `ANIMATION` | |
| `.showdmap` | 814-830 | `Game.playLevel` | |
| `.showstatus` | 832-866 | `Round.tick`, `Game.barPiece` | |
| `.showplayer` | 868-895 | `Game.pointerShape`, `Game.cursor` | |
| `.doplayer` | 897-967 | `Round.input`, `Round.cellAt`, `BUTTONS`, `Game.button` | |
| `.loadlevel` | 969-1017 | `new Round` | |
| `.nextlevel` | 1019-1113 | `Game.nextLevel`, `result` | |
| `.gameover` | 1115-1149 | `Game.gameOver` | |
| `.welldone` | 1151-1190 | `Game.wellDone` | |
| `.dohiscores` | 1192-1228 | `Game.enterName`, `signScore` | kept in `localStorage` |
| `.pause` | 1230-1251 | `Game.pause` | |
| `.intro` | 1253-1375 | `Game.intro` | see the differences below |
| `.options` | 1377-1422 | `Game.options`, `levelForCode` | |
| `.iconify` | 1424-1443 | full screen | |
| `.__data` | 1445-1497 | `tools/convert-levels.mjs`, `tools/extract-assets.mjs` | |

What Blitz Basic and the Amiga did for the game:

| | Port |
|---|---|
| Pictures, palettes, shapes, samples | `formats.js` reads the original files |
| Bitmaps and blits | `screen.js` |
| `PlayMed`, the module player | `med.js` |
| `Sound` | `audio.js` |

## Time

One turn of `.main` is one frame, 50 a second.

| What | Frames |
|---|---|
| Blocks appearing at the start of a level | 2 |
| A cell changing | 18, two for each of 9 shapes |
| An explosion | 34 |
| From the solving click to "passed" | 19, if nothing else is moving |
| A held button | a click every 12 |
| One pixel of the time bar | `time / 2 + 1`, the division truncated |
| Title, Hall of Shame, third page | 500 each, then again |

`CLICK_DELAY` is the original's `#DELAY_TIME = 10`. The delay ends when the
counter passes 10, on the 11th frame, and the button is read on the frame after.

## Things that look odd and are kept

- Bombs are not counted when the two maps are compared, so a bomb can stand where
  a block is wanted.
- A cell that is still exploding is skipped by a click.
- A bomb that is part of a level from the start is not drawn: only changed cells
  are.
- Clicks are accepted while cells are animating.
- The pointer is read only outside the click delay, so it stands still for a
  fifth of a second after each move.
- On the letter boards, a click types the last letter pointed at, wherever it
  lands.
- A click on "pause" held past the pause pauses again.
- Fourteen levels carry leftover blocks outside the map. The converter drops
  them: they are never shown or compared, and a click only empties them.

## Not the same as the original

- The shareware page, which asked for money by post and gave a 1996 address and
  telephone number, is replaced by a page of credits.
- "PRESS ESCAPE TO QUIT" is left out of the title page, with the quitting.
- The joystick cheat is left out.
- The Workbench button makes the page full screen. Where the browser has no full
  screen it does nothing.
- `samps/Explo3`, the sound of an explosion, is not taken: no level of the game
  can explode, and the archive does not say where the sample comes from.
- `Rnd` is replaced by `Math.random`. A changed cell becomes a bomb when
  `floor(random() * value * 2)` is 1. No level of the main set has bombs.
- A finger shows no pointer, and the cursor goes when it is lifted.
- On a tall screen a level is shown in three pieces: board, wanted board, panel.
- The sides are mixed a little (20%), as in the emulator, where the Amiga keeps
  them apart.
- Scores are kept by the browser, not in `Overdose.Scores`.

## How it was checked

The released game ran in FS-UAE with the AROS ROM, driven by scripts
(`tools/original/`). Results of 30 December 2026.

**Rules** (`oracle.mjs`): the same clicks in the original and in the model, then
the boards are compared. No difference in 1179 cells:

| Scenario | What was compared |
|---|---|
| `random` | levels 18, 26 (3 colours), 46 (4 colours) and 21 (2 colours, 11 x 11): 88 clicks on the boards, many on the first or last pixel of a cell and some just off the map; boards, move counter, restart |
| `solve` | level 15 passed in 3 moves: score 1120 (500 + 300 + time bonus 320), next password shown, name typed, the name and score in the Hall of Shame |
| `bombs` | on test levels put into a copy of the game: a blast, a chain of bombs, hidden bombs, clicks afterwards; a level whose only difference is a bomb passes by itself with 5420 points |
| `chance` | bomb values 1, 2 and 4: 42, 21 and 9 bombs out of 72 changed cells, against 36, 18 and 9 expected |
| `held` | ten seconds with the button down: 42 moves, one every 12 frames |

**Pictures** (`pictures.mjs`): the same steps played on the port's `Game`, and the
whole screen compared pixel by pixel at 36 points: title, Hall of Shame,
password board, levels, the cursor over a letter, a cell and a button, pause,
"above par", "well done", name entry, bombs. No difference in 2,359,648 pixels.
Left out of the comparison: the pointer, the time bar and the score, which depend
on the instant of the capture, and the title line the port drops.

**Music**: the module rendered by `med.js` against a recording of the emulator,
second by second, by their spectra: median correlation 0.99 over the whole tune,
the same tempo to within 35 ms in three minutes (one step, taken to be the
emulator's). The notes above the third octave, in two patterns, are too quiet in
the mix to tell by measurement: they are played as OctaMED's replayer plays
them.

**Effects**: the button, block, bonus and applause samples were found in
recordings with their waveforms matching (correlation 0.99 to 1.00 on the first
80 ms).

`npm test` replays the recorded boards (`test/fixtures/original.json`) and
screens (`test/fixtures/screens.json`, as hashes), checks the converter and the
copied files against the original archive, and plays the port's screens from the
title to the last level.

**Not compared**: the frame by frame course of the animations, the sound and
pause buttons' effect on the tune, "well done" after level 50, "game over" with no
place in the table, the losing and end-of-game samples, a real Amiga, and any
browser but Chrome.

## Keywords

The source stores keywords as two bytes. These meanings were read from the
context; no detokeniser was used.

| Code | Keyword | Code | Keyword |
|---|---|---|---|
| `800b` / `8021` | `If` / `Then` | `8022` / `80c0` | `Else` / `EndIf` |
| `8016` / `8018` / `8017` | `For` / `To` / `Next` | `800c` / `80c1` | `While` / `Wend` |
| `800e` / `800f` / `8010` | `Select` / `Case` / `Default` | `8002` | `End` |
| `8008` / `8009` / `8007` | `Statement` / `Function` / return | `8005` / `8006` | `Goto` / `Gosub` |
| `8042` / `808a` | `AND` / `OR` | `80b9` | modulo |
| `bc0e` / `bc0f` | `True` / `False` | `bc02` / `bc07` | `Int` / `Rnd` |
| `da02` / `da01` | `Peek` / `Poke` | `8037` | `VWait` |
| `b409` | pointer hit test | `b604` / `b605` | mouse x / y |
| `df04` | mouse or fire button | `cb01` | blit a shape |
