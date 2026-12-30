# Overdose: M0 report

Date: 30 December 2026. No game code written, nothing published, no commit. The original was run.

## Verdict

**GO**, as a JavaScript port of the Amiga game by Matthijs Hollemans (1996).

- The author declared the program, its sources and all related data files public
  domain (10 January 1999).
- The complete source is there, and all 19 files it includes are byte for byte
  inside the released game.
- The game is small, the rules are clear and the 50 levels are deterministic.
- No remake, fork or browser port found.

The original runs here in an emulator, and what was compared matches the reading
of the source (see Oracle).

![The game, from the screenshot shipped with the source](img/screenshot.png)

## Source

| | |
|---|---|
| Author | Matthijs Hollemans ("tICE", of Fantasy Freaks) |
| Language | Blitz Basic II, Amiga |
| Version | game dated 28 September 1996; source `hihi23`, version 1.25, 21 September 1996 |
| Source archive | `reference/Overdose_src.lha`, 245,607 bytes, on Aminet since 12 January 1999 |
| Game archive | `reference/overdose.lha`, 200,907 bytes, on Aminet since 7 May 1997 |
| Fetched from | `https://aminet.net/game/think/` |
| Checksums | `reference/SHA256SUMS` |

Both version strings read `Overdose 1.00 (21.09.96)`. The game was compiled a week
after that date; in what was compared it behaves as `hihi23` says.

The source is in Blitz's tokenised form: names, strings and comments are plain
text, keywords are two-byte codes (110 distinct ones). Their meaning is clear from
the context, so no detokeniser is needed. It comes with a level editor, a
development diary in Dutch and documentation in English and Dutch.

Abandonment: no later version found. The author wrote in 1999 that he no longer
develops for the Amiga. A web search found no remake or port of this game; the
HTML5 "OVERDOSE" on itch.io is an unrelated action game. The Hall of Light
database blocked the request and the author's GitHub listing was only partly
read. The author was not contacted.

## Licences

| Files | Notice |
|---|---|
| Everything in the source archive | `overdose/README`: "all related data files to be PUBLIC DOMAIN", signed by the author |
| `Overdose.Docs` (both archives) | older text: "(C)opyright 1996 Fantasy Freaks", shareware. Superseded by the 1999 declaration |
| Released executable | the author's program, plus the Blitz Basic II runtime (Acid Software) and whatever Blitz links in |

The Aminet readme files state no licence: the declaration is only inside the
source archive.

Doubts that remain:

- `samps/Explo3` carries the tags of another program ("Audio Master"), another
  name ("Explo4shortmix.iff") and a 1991 file date. It is probably not the
  author's. It is only played by bombs, and no level of the main set has any.
- `samps/dynamite9.med`, the title music, is tagged "tICE 1996": the author's
  tune. Its instrument names suggest samples from collections. Not verified.
- The other sounds carry the tag of a sampling program and a path on the
  author's own volume.
- The levels are by the author and friends. The author's declaration covers
  them; the others signed nothing.

The idea comes from "Inverso", in the book *Het Groot Grafisch Commodore Boek* by
R. Baumann (the author says so in `Overdose.Docs`). It belongs in the credits.

## The game as the code plays it

- Two patterns: a large one to work on and a small one to copy. Playable size from
  3 to 11 cells each way.
- A click changes the four orthogonal neighbours of the chosen cell, not the cell
  itself. Neighbours outside the map are ignored.
- A changed cell advances: empty, purple, blue, yellow, empty. A level uses the
  first 2, 3 or 4 of these.
- The level ends when the two patterns match and no animation is running. Bombs
  are ignored in the comparison.
- Only a number of moves within par passes. Above par the level is replayed, with
  no points.
- Score: 500, plus 100 per move under par, plus 10 per pixel left on the time bar
  (92 pixels). The bar gains a pixel every `time / 2 + 1` frames (integer
  division), so at 50 Hz it fills in roughly the level's `time` in seconds.
  Running out only loses the bonus.
- Restart keeps the score. There are no lives; a game ends with the exit button or
  after level 50. Ten names in the "Hall of Shame".
- Each level has an 8-letter password, shown when the previous one is passed. A
  wrong or empty password starts at level 1.
- A held button repeats a click every 12 frames (measured). Clicks are accepted
  while cells animate.
- Bombs: a changed cell may become one, the more likely the lower the level's
  value (about 1 in twice the value, if Blitz's `Rnd(n)` is uniform; not
  checked). Clicking next to a bomb blows up a 3 x 3 area, and bombs chain.
  Exploding cells cannot be changed until the animation ends.
- Screen 320 x 212 in 32 colours, mouse only, five buttons: back to Workbench,
  sound, pause, restart, exit. A joystick combination enables cheats.

## Levels

`levels/levels.bin` holds a 2-byte count and 354-byte records (size, time, par,
bomb value, number of colours, password, the two patterns).

| Levels | 2 colours | 3 colours | 4 colours | Bombs | Size | Time (s) | Par |
|---|---|---|---|---|---|---|---|
| 50 | 28 | 11 | 11 | none | 3-11 | 8-80 | 4-40 |

The 50 passwords are distinct and can all be typed. A solver written for this
report finds every level solvable within par; in 2 of them par is the minimum.

Four more files, by the level designers, hold 49 levels: 35 repeat a level of the
main set, 14 do not. Twelve of the 49 use bombs.

## Graphics and sound

- Pictures, block sheets and fonts are IFF ILBM. Converting them needs a small
  decoder; it was tried on the screenshot and three other pictures.
- The source includes four `.shp2`/`.shp` files (Blitz shape format). Each has a
  similarly named ILBM picture. They have not been decoded.
- Seven sound effects in IFF 8SVX: straightforward.
- Title music in OctaMED `MMD0` format: the web page needs a small player or a
  pre-rendered file. This is the least known part of the work.

The title art is a good base for the cover:

![Title art](img/title.png)

## Oracle

**Level 1, executable.** The released game runs in FS-UAE 3.1.66 on an emulated
A1200 with the free AROS ROM that FS-UAE carries, so no Kickstart is needed. It
runs on a virtual display and takes mouse input from a script
(`tools/original/`).

Compared on 30 December 2026, with moves chosen from the source beforehand:

| What | Result |
|---|---|
| Title, password screen | shown; a password typed with the mouse opened level 50 |
| Boards of levels 1, 2 and 50 (6 pictures, 86 cells), 2 and 4 colours | every cell as predicted |
| Level 1 solved in 2 moves | "WELL DONE", score 900 = 500 + 2 x 100 + time bonus 200, password `PARTSOFM` |
| Level 2 solved in 9 moves, par 5 | "above par" message, score unchanged, level replayed with moves at 0 |
| Time bar, level 1 (time 8) | 87 pixels in 8.8 s; 88 predicted |
| Time bar, level 50 (time 80) | 26 pixels in 22.0 s; 27 predicted |

The predictions of the bar assume 50 frames a second, and the times are wall clock.

![A level passed, in the original](img/original-level-done.png)

![Level 50 after five moves](img/original-level50.png)

These were the first tries, made with a scaled picture. M1 went further, with
every Amiga pixel captured as 2 x 2: 3 colours, bombs, the Hall of Shame, the
restart and exit buttons and a held button. See `specs/port-map.md`.

## Decisions for the owner

| | Question | Proposal |
|---|---|---|
| D1 | Oracle | settled: FS-UAE with AROS works (see Oracle) |
| D2 | Extra levels | port the 50; keep the bomb rules in the model, tested; decide later about a bonus set with the 14 other levels |
| D3 | Audio | keep the author's music and effects; leave `Explo3` out unless a bonus set needs it, then make a new one |
| D4 | Shareware screen (asks for money, gives a 1996 postal address and phone number) | drop it from the port; credits instead |
| D5 | `reference/` holds both archives as published, which include that address | keep them unchanged |
| D6 | Name and folder | `overdose`, the game's own name; no trademark search made |

Also proposed, without a choice to make: replace the Workbench button, which has
no meaning in a browser, and keep the passwords.

## Following effort

Small to medium.

| Phase | Content |
|---|---|
| M1 | levels converter, rules and timing in JavaScript, tests, `specs/port-map.md` |
| M2 | graphics, title, screens, mouse and touch, fit to the window, sound and music, comparison with the original |
| M3 | release documents, `PROVENANCE.md`, `THIRD_PARTY_NOTICES.md`, cover, card in the index |

The original screen is 320 x 212 with the controls on the right: it scales well on
a desktop. On a phone in portrait the panel has to move below the board, and an
11 x 11 board gives cells of about 30 pixels.

## Delivered

- `reference/`: the two archives and `SHA256SUMS`.
- `.gitattributes`, `.gitignore`.
- `docs/`: this report, the screenshot and the title art (PNG, converted from the
  archive) and three pictures of the original running.
- `tools/original/`: how to run the original and drive it from a script.

The analysis scripts (LHA contents, ILBM to PNG, level statistics, solver, board
comparison) were temporary and are not in the repository.
