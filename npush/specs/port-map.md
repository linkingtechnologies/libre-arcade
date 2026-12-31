# Port map

Source: `reference/npush-r37/npush.cpp`. Evidence: level 1 of the collection's hierarchy, the original run as an oracle
(`tools/compare.mjs`).

| npush.cpp | Port |
|---|---|
| `Box`, `Message`, `Prompt` | `NPush.box`, `message`, `prompt` in `public/src/npush.js` (`frame` holds what the two share) |
| `Config` | `Config` |
| `Screen::init`, `clear`, `printText`, `render`, `getChar` | `NPush.printText`, `renderTitle`, `renderCorner`, `getChar`; `Term.erase` |
| `Coord`, `findPath` | plain objects, `findPath` |
| `Menu` | `Menu`; `drawBigLogo` takes its lines from `assets.js` |
| `ControlsConfigurator` | `NPush.configureControls` |
| `LevelSelector` | `NPush.selectLevel` |
| `Game` | `NPush.game` |
| `Player` | `Player` |
| `Level` | `Level` |
| `main` | `NPush.main` |
| curses | `public/src/term.js` |
| `getch()` | `yield`, resumed by `NPush.send` |
| `levels/Level*`, read with `opendir` | `public/src/assets.js`, written by `tools/make-assets.mjs`, sorted by bytes |

## Differences

| Original | Port |
|---|---|
| A walk with the mouse is not put on the undo stack | It is. The comparison turns the old behaviour back on (`originalUndo`) |
| `getField` outside the map reads past the vector | It gives a wall; `Level` has no other change |
| `main` returns after "Quit" | An empty terminal with a line of explanation; Enter starts `main` again |
| Strings in English | Italian ones from `words.js`; the comments of the levels are translated as they are drawn, the map is not touched |
| Lines longer than the buffer, rows beyond the screen | The same: `fgets` pieces of 79 characters, `move` fails and printing goes on at the cursor |
| Input from a terminal | Keys, on-screen actions (they do not pass through `Config`, so rebinding keys leaves the buttons as they are), clicks on menu lines, the pointer |

## Comparison

`tools/oracle/oracle.sh` compiles `npush.cpp` unchanged with `ncurses.h` and `curses.cpp` of the same folder. Each script of
`tools/scenarios.mjs` runs on both; after every input the screens are compared: 80x24 characters, bold, reverse and colour
pair of each cell, and the cursor. `replay.py` repeats the drawing calls on the real ncurses (6.4) through its library.

- 64 scripts, 25,519 screens: no difference.
- The mouse of the random scripts stays on cells of the map, because outside them the original is undefined.
- `test/fixtures/oracle.json` keeps the scripts with a SHA-256 of the original's screens; `npm test` checks the port against
  them without a compiler.

Not compared: colours and font of a terminal (the port's are those of a text console, close to the project's screenshots),
curses' reading of the keyboard, the mouse protocol of a terminal, timing.
