# Port map

Verification level: **1, executable oracle** (the unmodified Java classes).

| Java | JavaScript | Checked by |
|---|---|---|
| `Sharik`, `Player`, `TailSharik`, `CrazySharik`, `Vector2D` | `field.js` | state traces |
| `Keyboarder` | `field.js` (`Keyboarder`) | state traces, unit test |
| `Field.start`, `update`, `findWinner`, `updatePositions`, `changeGameState` | `field.js` (`Field`) | state traces |
| `Field.keyPressed`, `Game.displayMenu`, `Game.setStatus` | `game.js` | unit tests only |
| `Field.render`, `Renderer`, `DefaultSharikLook` | `renderer.js` | picture comparison |
| `PlayerColorFilter`, `Image.SCALE_SMOOTH` | `skin.js` | sprite bytes |
| `java.util.Random`, `Collections.shuffle` | `java-random.js`, `Field.shuffle` | state traces |
| `Game.run` (frame loop) | `main.js` | not compared |

## Exactness

- Java `float` arithmetic is reproduced with `Math.fround` after every
  operation. Time is in milliseconds, as in the original.
- Two generators, as in the original: `Game.random` (ropes, big-ball kicks,
  update order) and the one behind `Math.random()` (start positions). The
  oracle seeds both.
- `tools/oracle/run.mjs`: 20 games, 1 to 4 players, up to 7,200 frames each,
  every position, velocity, link, owner and game state equal on every frame.
  Some of the games end in a win. A bot supplies the keys and the Java side
  replays the same script.
- `tools/oracle/pictures.mjs`: 45 of 50 tinted and reduced sprites are
  byte-identical; the other 5 differ by one level in the blue channel of a few
  pixels. Field pictures differ by about 0.01 levels per pixel on average
  (line smoothing). Text is drawn by another font rasteriser: the menu differs
  by about 2 levels on average, around the letters.

## Kept as it was

- With no small ball tied directly to the player, `findWinner` counts the last
  one as tied.
- A win needs the same winner on two checks one second apart.
- The candidate winner and the check timer are not reset by a new game.
- A key let go while the game is paused stays held until pressed again.
- With four players the sets are assigned as the code does (blue P L ; ',
  red Y G H J, black W A S D), although the archive page numbers them
  differently.
