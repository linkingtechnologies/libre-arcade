# Port map

The original is in [`../reference/space-logic-adventure/`](../reference/space-logic-adventure/).

## Verification

**Level 1, executable oracle.** `npm run compare` builds the untouched original, plays 25 scripted games with it on a
virtual display and plays the same scripts with the port: the whole game from the menu to the last screen, the menu and
its level codes, the credits until they return by themselves, losing and leaving in every state, and three games of
random keys on each level.

Compared:

- every picture, all 860×700 pixels (by hash, and byte by byte for a selection);
- every call that starts, stops or changes the volume of a sound, with the frame it happens in.

Result on 2026-12-31: 25 games of 25 agree, 26,343 frames, 320 of them also compared byte by byte, and every sound call.

`npm test` replays the recording (`test/fixtures/oracle.json`), drawing only when something changes, as the page does.

Not compared:

- the sound that comes out: the files are the original ones, played by Web Audio instead of OpenAL;
- time on a real machine: the oracle advances exactly 1/60 s a frame, the page follows the clock of the screen;
- the original on a graphics card: its smoothing may differ from Mesa's software renderer by a shade;
- the window: size, position, closing;
- the Italian texts and the touch wording, which the original does not have (that they fit is tested).

## Functions

| Original | Port | Notes |
|---|---|---|
| `main.cpp`: loading `_list.txt` | `game.js` `parseList`, `load.js` | |
| `main.cpp`: `eventReceiver`, `setCurrentScreen` | `game.js` `Game` (`show`, `openLevel`, `activate`) | |
| `main.cpp`: background, menu background | `screen.js` `tiled`, `background`, `menuBackground`, `menuFromScreen`, `menuClean` | |
| `main.cpp`: main loop | `main.js` (page), `tools/replay.mjs` (comparison) | sounds, events, update, draw |
| `screen.hpp` `drawText`, `drawCenteredText` | `screen.js` `text`, `centered`, `layout` | layout of `sf::Text` in SFML 2.5 |
| `menuscreen.cpp` | `game.js` `press`, `type`, `drawMenu` | |
| `level.cpp` `loadMapFromFile`, `parseRow` | `level.js` `parseLevel`, constructor | |
| `level.cpp` `closeMapBorders` | `level.js` `closeBorders` | |
| `level.cpp` `cartesianToIsometric`, `addFieldToVertexArray`, translation | `tiles.js` `isometric`, `placeLevel` | |
| `level.cpp` `processEvent`, `movePlayer` | `level.js` `press`, `turn`, `move` | the step into nothing is refused |
| `level.cpp` `stepOnField`, `changeGameState`, `update` | `level.js` `stepOn`, `change`, `fade`, `play` | |
| `level.cpp` `draw` | `game.js` `drawLevel` | |
| `hero.cpp` | `level.js` `hero` | |
| `creditsscreen.cpp`, `endscreen.cpp` | `game.js` `drawCredits`, `drawEnd`, `press`, `update` | |
| `soundmanager.cpp` | `sound.js` `SoundBoard`, `audio.js` | |
| `tileset.hpp`, `spriteinfo.hpp`, the table of `main.cpp` | `tiles.js` `SPRITES` | |
| SFML, OpenGL | `screen.js` `quad`, `sampled`, `blend` | the rules of Mesa 22.3's software renderer |

## Differences

- *quit* goes to the Libre Arcade page instead of closing a window.
- The step into nothing on level 5 is refused; the original stops with an error.
- The clock of the game stops while the help or the level code box is open and while the page is out of sight.
- Sound starts with the first key or touch, as browsers require; there is a button to silence it.
- A click or a tap works the menu; the level code can be written in a box; five buttons stand for the keys.
- On a touch screen "press enter/spacebar" reads "tap".
- Italian.
- The window is scaled to fit the page, and is drawn only when its content changes.
