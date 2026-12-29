# Katchit: M0 report

Date: 2026-12-29. Scope: rules, rights and port size. No code ported, no file
from the archive added to this repository, nothing from the package compiled or
run.

## Verdict

**GO**, with the decisions D1 to D4 below. The code is GPL-2.0-or-later, the
game is small, and most of the art comes with its POV-Ray sources. Two assets
need care: the penguin (Larry Ewing's Tux) and the sounds (taken from
kreversi).

## Source examined

- `katchit-0.2.tgz`, 825,161 bytes
- From `ENTERTAIN.iso` (folder `entertain/`) of
  https://archive.org/details/hemming-linux-games-and-entertainment-for-x-windows
- SHA-256: see "Archive checksum" at the end
- Author: Pascal Georges. ChangeLog: 0.1 on 2 March 1999, 0.2 on 2 April 1999
- KDE 1 / Qt 1 application, C++. The About box still says 0.1
- The archive also holds build output (objects, a Linux binary, editor backups)

## The game

One player on a grid. Reach the penguin on the top row. Enemies move after each
of your moves. Water blocks everybody, mines kill whoever steps on them.

### Setup (`game.cpp`, `generateGame`)

- Each square is land with probability (65 + level)%, otherwise water. From
  level 35 there is no water.
- Player: random square of the bottom row. Penguin: random square of the top
  row. Both squares are forced to land.
- Enemies start on land, at least 5 rows above the bottom.
- One orange enemy, plus N others: 50% blue, 40% yellow, 10% orange.

| Difficulty | N at level L | Bonuses at level L |
|---|---|---|
| easy | 5 + L - 1 | max(2, 5 + 1 - L) |
| normal (default) | 10 + L - 1 | max(2, 3 + 1 - L) |
| hard | 15 + L - 1 | 2 |

- Board: 20x20 (default), 20x30, 20x40, 50x50, 100x100. Visible part: 10x8,
  15x12 (default), 20x16, with smooth scrolling.

### Turn (`katchit.cpp`, `keyPressEvent`)

- The player moves to one of 8 neighbours. A move into water does nothing.
  Stepping on a mine ends the game.
- Then: bonus pickup, contact with an enemy, penguin reached, enemy turn,
  contact again.
- Actions on the target square (the player's square or a neighbour, empty):
  make water, make land, lay a mine (on land only). **Actions cost no turn.**
- Each level adds 3 water, 3 land and 1 mine to what was left. Death resets
  stock, score and level.

| Bonus | Score | Water and land | Mines |
|---|---|---|---|
| 1 | 100 | +1 | +1 |
| 2 | 200 | +3 | +1 |
| 3 | 400 | +5 | +2 |

### Enemies (`enemyTurn`)

All of them jump onto the player when adjacent. Otherwise they step to a free
land or mine square among the 8 neighbours.

- Blue: stays still 1 time in 3, otherwise random.
- Yellow: random 85% of the time, toward the player 15%.
- Orange: toward the player 90%, random 10%.

An enemy that steps on a mine disappears and the square becomes water.

### Behaviour of the original to keep or fix

1. No check that the penguin can be reached (the source says so: "(!?)").
2. The adjacent jump ignores water between diagonal squares. For blue enemies
   it happens only if they decided to move.
3. When an enemy dies on a mine, the next one in the list skips its turn.
4. A diagonal move into the board edge slides along the edge.
5. There is no "wait" key that passes the turn.

Items 2 and 3 are read from the source and not observed in a running game.

## Controls in the original

Numeric keypad or arrows/Home/End/PgUp/PgDn to move, Space or `+` for the
target, Enter to change action, `0` or Insert to act. A port needs touch
controls and on-screen action buttons, which would be new.

## Licences, file by file

| Files | Origin and licence | Use in a port |
|---|---|---|
| `main`, `katchit`, `katchit_menu`, `game`, `board`, `spritebase`, `spritefield` (`.cpp`/`.h`), `resources.h` | (C) 1999 Pascal Georges. GPL "version 2 or later" in the header of each of these files (checked) | yes |
| `COPYING` | GPL 2 | yes |
| `pics/{player,target,enemy*,bonus*}` and their `.pov`, `.ini` | Rendered from POV-Ray scenes in the package. No per-file notice; covered by the package `COPYING` | yes |
| `pics/bg_*`, `pics/others/action_*` | GIMP exports, no notice. No scene file, so authorship of the textures is not documented | yes, with that caveat, or redraw |
| `pics/penguin/linux-penguin.gif` and frames | Tux. Not Georges's work. Larry Ewing permits use if he and The GIMP are credited (from general knowledge: verify the wording before release) | D1 |
| `sounds/*.wav` | `sounds/README`: "Sounds taken from kreversi". Original author unknown | D2. Only `lost.wav` is played by the code |
| `QwSpriteField.h` | (C) 1995-97 Warwick Allison (Troll Tech). No licence text seen in the header | not needed, do not copy |
| `docs/en`, `docs/fr` | Manual built from the KAbalone handbook template (the titles still say KAbalone) | rewrite |
| autotools files, objects, binary | build material | no |

`timrom.ttf` is used by the bonus scenes to render a "$". Only the rendered
pictures would be used.

## Is it abandoned?

- No release after 0.2 is known.
- GitHub repository search for `katchit` returns unrelated projects.
- `sources.debian.org` has no package named `katchit`.
- One extended web search found no trace of the game, no web version and no
  remake. "Katchit" is also the name of an unrelated mobile app.
- Not checked: SourceForge, KDE's old application indexes, the author's old
  home page in the Wayback Machine.
- A Pascal Georges later maintained the Scid chess database. Nothing seen links
  the two, so do not state it. Nobody was contacted.

## Verification plan

Level 1 (executable oracle) looks possible without KDE 1: compile `game.cpp`
unchanged against small stand-ins for the few Qt and KDE types it uses, feed
it a recorded random sequence, and compare state after every input with the
JavaScript port. The turn order lives in `katchit.cpp`, so the harness has to
reproduce `keyPressEvent`. Not tried yet. If it fails, fall back to level 3
(source review).

Drawing and scrolling would be checked by eye: there is no running original.

## Port size

About 500 lines of game rules (`game.cpp`) and about 200 of turn logic. The
rest is KDE menus and Qt drawing to be rewritten for a canvas. Small.

## Open decisions

- **D1, penguin:** keep Tux with attribution (recommended), or draw a new one.
- **D2, sound:** synthesise a new "lost" sound (recommended), or first try to
  trace the kreversi file to its author and licence.
- **D3, original quirks:** keep them and document them (recommended), or fix
  the skipped enemy turn and add a reachability check.
- **D4, sizes:** keep all board sizes (recommended: keep, fit the view to the
  screen), or only the defaults.

## Archive checksum

`a27999a52702de5a0957c5c9b4175a43503748bbb8a70de810027483ae03e82b`
