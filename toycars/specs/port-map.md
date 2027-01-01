# Port map

The original is in [`../reference/toycars-0.3.10/`](../reference/toycars-0.3.10/).

## Verification

**Level 1, executable oracle.** The original, unchanged, is compiled with `tools/oracle/`: its clock becomes a virtual
one, its keyboard a script, and at every picture it writes down the state of the game. `node tools/oracle.mjs` records
twelve races (`tools/scenarios.mjs`); `node tools/compare.mjs` replays them on the port.

**State: identical.** Every number of every car (position, speed, forces, wheels, laps, path, signs), the views, the
dust and the bomb are equal bit for bit at every picture: 15,215 pictures, on all seven tracks, in the three games, with
one to six cars, one to four people, two screen sizes besides 1024x768 and two lengths of picture. The port is given the
original's own results of `sin`, `cos`, `atan`, `atan2` and `exp`, which differ between libraries in the last bit; with
the browser's own ones a race can drift after a while.

`npm test` replays a short form of the recordings (`test/fixtures/`): all the keys and times, the state every hundredth
picture.

**Pictures: compared, not identical.** `tools/pixels.html` draws in the browser the pictures the original saved and
counts the pixels that differ. In 38 pictures of twelve races, 0.3% to 3.8% of the pixels differ. By eye the
differences are:

- the small map, which the original draws over memory it never wrote (coloured patches, most visible on the large
  tracks: it is what brings Arizona to 3.8%);
- single pixels on the edges of tiles, letters and turned pictures, where the two graphics systems filter differently
  (the original ran on Mesa's software renderer);
- the faint ring of an explosion, the same shape a few shades apart.

**Sound calls: identical.** FMOD is not free and not in the sources, so `tools/oracle/fmod/` stands in for it and writes
down every call. `tools/sound.mjs` compares them with what `audio.js` asks for, at every picture of the twelve races:
which sound starts, where every engine and tyre is and how fast it moves, the listener, every volume and pitch (as the
single-precision numbers FMOD receives), and the distance up to which each sound is at full volume.

**Not compared:**

- what is heard: FMOD turned those numbers into sound (loudness over distance, left and right, Doppler, the random pitch
  of the bang), and the page does it with Web Audio. Nobody has compared the two by ear;
- the menus, credits and pause screen, which are drawn from the code;
- time on a real machine: the oracle's clock is virtual;
- the original on a graphics card.

## Chance

The original defines its own `drand48` on top of `random()`, and seeds it with a clock that the oracle holds at 0.
`random.js` is glibc's `random()`. The page seeds it with the time.

## Functions

| Original | Port |
|---|---|
| `main.cpp`: menus, choice of game, track, players and cars | `menus.js`, `main.js` |
| `main.cpp`: splash, credits, pause | `render.js` (`splash`, `page`, `banner`), `main.js` |
| `main.cpp`: main loop, keys | `main.js`, `keys.js` |
| `main.cpp`: loading tracks, cars, tiles | `tools/data.mjs`, `track.js`, `assets.js` |
| `Menu.cpp`, `TcPreferences.cpp` | `menus.js`, `render.js` `menu` |
| `CarGame.cpp`, `HotPotatoGame.cpp`, `KnockOutGame.cpp` | `game.js` |
| `Player.cpp`, `RobotPlayer.cpp`, `RobotHotPotatoPlayer.cpp` | `players.js` |
| `Vehicle.cpp`, `Wheel.cpp`, `PacejkaCurve.cpp`, `MyFisix/` | `physics.js` |
| `ToyCar.cpp`, `WheelSprite.cpp`, `PlayerBomb.cpp`, `Kaboom.cpp` | `sprites.js`, `render.js` |
| `Startline.cpp`, `StartLight.cpp`, `Minimap.cpp`, `NeedleImage.cpp`, `StaticImage.cpp`, `Tileset.cpp` | `render.js`, `game.js`, `track.js` |
| `Scoobie/ScParticles` | `particles.js` |
| `Scoobie/`: views, sprites, pictures | `painter.js`, `render.js` |
| `glf/` | `font.js` |
| FMOD calls in `Player.cpp`, `CarGame.cpp` and the other games | `audio.js` (`listen`, `started`, `Sound`) |
| `Controllers.cpp`, `TrackEditor.cpp`, `tinyxml/` | not carried over |

## Differences

Made on purpose:

- The title song is left out; two cars are renamed.
- The picture takes the shape of the window (at least 800x768, or 640x600 on a small screen), instead of a screen size
  chosen in the preferences. The title picture shrinks when it does not fit.
- Preferences keep particles, fuse length and sounds. Screen, full screen, music and controllers are gone, with "Quit".
- Gamepads, user tracks and cars, and the two editors are not carried over.
- The start line is drawn from the values of the track being raced; the original keeps those of the first race run.
- Only the first eight cars are heard.
- Added: buttons for mouse and touch, Italian, a sound switch, help, a Back button in the menus, pause when the page is
  left.

The original's faults:

- The Corner track asks for `Corner.map` while the file is `corner.map`, so on Linux it does not load. Here it does.
- In Hot Potato, after the explosion a hard collision makes the original use the bomb it has already deleted, which can
  crash it (confirmed with AddressSanitizer). The port does not.
- The text of the pause is drawn and never shown, because the screen is not swapped. Here it shows.

Kept as they are: among others, the grip under each wheel is read at a place that does not turn with the car.
