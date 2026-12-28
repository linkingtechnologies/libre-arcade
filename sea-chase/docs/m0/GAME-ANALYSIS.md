# Sea Chase: game analysis (M0)

Read from the disk's sources. M0 did not run the game; [M1](../m1/M1-REPORT.md) since has, and says which of
these rules were observed. Labels are those of
`DSPSEA.SRC` unless stated. It describes the release; the 1982 prototype
differs as listed in [PROTOTYPE-COMPARISON.md](PROTOTYPE-COMPARISON.md). Times assume NTSC (59.92 frames a second) and no missed frames.

## Shape of a game

You steer a submarine under a surface ship. Collect eleven treasures, then a twelfth pickup, the missile,
which arms the submarine and changes its colour. Fire it upward into the ship. The level is then won.

- One screen, 40 columns by 12 rows. Status line, sky, waves, open water with 20 mines in a 5 by 4 grid, sea bed,
  a row with reserve submarines and the fuel gauge. There are no other maps.
- **Levels**: the level number rises without limit; the difficulty step (`ROUND`) stops at 7. The treasure's
  shape is chosen by level modulo 8, so shapes repeat after level 8. The eighth is a monogram `EF`.
- **Missing the ship** (the missile hits something or reaches the top) repeats the level, treasures and all.
  "MISSION FAILED, REPEAT LEVEL n" or "MISSION SUCCESSFUL, ADVANCE TO LEVEL n".

## Controls

Joystick: thrust in four directions (diagonals combine). Button: torpedo, or the missile once armed.
`START` restarts, `OPTION` pauses, `SELECT` on the title chooses difficulty A to D.

## Program structure

`SEACHASE` (entry) copies the fonts and goes to `TITLE`. In play, the main loop paints the sky with raster
timing, updates the score and watches `START`; the vertical blank routine `VB` runs the game. Two display
list interrupts move players 2 and 3 between the ship (top) and the drones (below). Screens: title, attract
(after the tune ends), game, mission result, game over.

## Submarine

- Thrust changes the velocity by 4 units a frame; friction bleeds it off `FRICVAL+1` times a frame.
  Difficulty A to D gives `FRICVAL` 8, 6, 4, 2: harder levels are more slippery.
- Leaving left or right wraps around. The top is a ceiling.
- 5 submarines (4 shown in reserve). One extra at 10,000 points, once.

## Collisions (`HITEST`, `MISSER`, `POLCHECK`)

The game has no geometry of its own for this: it reads the GTIA collision registers.

| What touches what | Result |
|---|---|
| submarine and mines, explosions, falling charges or sea bed (playfield colours 0, 1, 3) | lost |
| submarine and a drone, or a drone's torpedo | lost |
| submarine and treasure | collected, fuel added |
| drone and your torpedo | destroyed, 250 |
| drone and mine, explosion or sea bed | destroyed, **and still 250** |
| any torpedo and playfield | torpedo gone; an active charge in that column detonates, 5 points if the torpedo is yours |
| armed missile and playfield | missile explodes, mission failed |
| armed missile and ship (players 2 and 3, high on screen) | ship sinks |

The charge test compares columns only, not heights. Collision is per pixel and per hardware colour, so a
faithful port needs the same pixel masks, not bounding boxes.

## Enemies

**The ship** crosses from column to column and back, one step every 4 frames (every 2 at difficulty D). At
each of six columns it drops a **depth charge** if that column is free. A charge falls, and explodes at
random (1 in 8 per row) or at row 9, clearing a 3 by 2 area.

**Drones** (at most two) are dropped on a visit to a column whose charge is still busy. Probability by
`ROUND + DEMO + DIFFICULTY`:

| index | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7+ |
|---|---|---|---|---|---|---|---|---|
| first drone | never | 1/8 | 1/4 | 1/2 | always | always | always | always |
| second drone | never | never | never | never | 1/8 | 1/4 | 1/2 | always |

So level 1 at difficulty A has no drones. A drone sinks, then moves in straight legs in a random direction,
trying up to four times for empty water, and fires a torpedo at each decision if its last one is gone.

## Resources

**Fuel.** Starts at 83 units, one spent every 16 frames: about 22 seconds. A siren starts when the gauge is
low; at zero the submarine sinks. A treasure adds 6, 6, 5, 5, 4, 4, 3, 2 gauge cells of 4 units for
`ROUND` 0 to 7, up to a full gauge.

**Bonus, which is also the time limit.** Starts at 1000 x (`ROUND`+1), loses `ROUND`+1 every 8 frames, and
ends the game when it runs out. What is left is added to the score when the ship sinks.

The subtraction is decimal and drops the borrow when the low two digits are not zero. Where `ROUND`+1 does
not divide 100 the counter sometimes **goes back up**, and the level lasts longer than intended. A
simulation of those lines gives:

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8+ |
|---|---|---|---|---|---|---|---|---|
| Seconds | 134 | 134 | 401 | 134 | 134 | 401 | 935 | 267 |

Predicted from the source, confirmed by running it in M1, and a behaviour to keep in a port.

**Submarines**: see above. **Torpedoes**: unlimited, one in flight.

## Scoring

| Event | Points |
|---|---|
| treasure or missile pickup | 20 x (`ROUND`+1): 20 to 160 |
| drone destroyed, by anything | 250 |
| depth charge torpedoed | 5 |
| ship sunk | the remaining bonus |

The score is six decimal digits. The high score lasts until power off. The code keeps interleaved scores and
a player index for a second player that nothing ever selects.

## Attract mode

`DEMO = 5`: the ship, charges and drones run at raised drone odds; the submarine takes no input.

## Sound

Title tune: two pure POKEY voices a step apart, played by `PLAYER.SRC`; its first data byte is skipped by
the player's pre-increment. Note list in [title-theme.txt](../../evidence/m0/title-theme.txt). In play:
torpedo, explosions, movement, treasure jingle, extra-life warble, low-fuel siren, sinking ship.

## What a port must reproduce or replace

ANTIC modes and display list, raster colour changes, player/missile graphics and collision registers, POKEY
tones and noise, the random register, the OS timers (`SETVBV`), and the OS ROM font.
