# Technical analysis

## Modules

| Area asked for | File | Main labels |
|---|---|---|
| Game logic | `dspant.src` | `BEGIN`, `MAINLOOP`, `SETUP`, `ANTMOVE`, `CUBESCAN`, `CUBEMOVE`, `CUBEDROP`, `SETDONE`, `DEATH`, `SCOREADD`, `BONUSER`, `SCHECK` |
| Enemies | `bl2ant.src` | `EATDRAW`, `EATPIC`, `EATMOVE`, `TOPMOVE`, `DOOM`, `LEFTIE`, `WANDER` |
| Underground | `bl1ant.src` | `BOARDRAW` (strata, rocks, nest, sugar), `DLINT`/`DL2INT` (sky and soil colours) |
| Underground hazards | `bl3ant.src` | `ROCKER`, `RFALL`, `EDEATH`, `DEDEAT`, `EGGER`, `EGSPLOSION` |
| Graphics | `datant.src` | playfield charset at `$AA00`, three display lists |
| Graphics | `bl1ant.src`, `bl2ant.src` | `ANTPIC`, `ANTDRAW`, `EATPIC` (player sprites) |
| Graphics | `ANTSET.CHR` (disk only) | title charset; demonstration input at `$BB30` |
| Front end and sound | `title.src` | title, level and player choice, `VBIROUT` music player, `NOTES` |

## Hardware the port has to reproduce

- ANTIC mode 4 playfield, 40 columns. **The screen memory is the map**: there is no
  separate level array. Display list interrupts change charset and colours per band.
- Players 0-3 for the ant and the anteaters; missiles, merged into a fifth player,
  for the four sugar cubes.
- **Collisions are pixel overlaps read from GTIA**: ant against anteater, ant against
  sugar, anteater against falling rock or blast. A port with boxes would change the game.
- Random numbers from POKEY; speed from software delay loops (`MNDELAY`), with the
  60 Hz system timers for the bonus clock and pauses.

## Rules as read from the source

- The ant starts in the nest at the bottom right. Four sugar cubes lie on the surface
  at the top left; bringing all four home ends the level.
- Digging is slower than walking (`ANTSPEED` 5 against 3) and scores 2 per cell.
- Five eggs per life; an egg bursts after a delay over 3 by 3 cells and kills
  anteaters, and the ant.
- Six rocks at fixed places fall when the cell under them is dug out; they crush.
- An anteater killed scores 200.
- A bonus counts down; at zero the ant dies. What is left is added to the score.
- Three ants, one more for each level completed. Two players alternate.
- One anteater on level 0, two on level 1, three from level 2; the game gets faster up
  to level 10. Levels stop counting up at 34.
- After the title, a demonstration replays recorded joystick input.

## The anteaters

Each moves every fourth pass of the main loop, on a cell grid, in one of three states:

1. **Surface patrol.** Walks back and forth; if the ant is on the surface it turns
   towards it. When the cell below is open it goes down and wakes the next anteater.
2. **Chase.** Picks at random whether to try the vertical or the horizontal direction
   towards the ant first. It does not turn straight back (except one time in four).
   If neither works, it wanders.
3. **Wander.** Prefers a turn now and then over going straight, reverses only as a
   last resort, and goes back to chasing with one chance in 32.

They enter only empty cells. **The player therefore builds the enemy's maze.**

## Originality of the algorithms

The code reads as hand-written for this game: its own screen-as-map logic, three-state
pursuit with no path search, and Atari idioms (collision registers, display list
interrupts). No library or borrowed routine was recognised. The ideas one by one
(digging, falling rocks, timed bombs, chase and wander) were current in arcade games
of 1982; the combination, with the enemies confined to player-made tunnels and a
fetch-and-carry goal, is the distinctive part. No comparison with the code of other
games was made, so this is a reading of this source, not a proof of priority.

## Things a faithful port should keep in mind

- `MNDELAY` doubles `ROUND` and halves it again around its comparison.
- The source text differs in three places from the object on the disk
  (see [SOURCE-PROVENANCE.md](SOURCE-PROVENANCE.md)); the port should follow the object.
