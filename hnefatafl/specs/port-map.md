# Port map

## Functions

| Original (`src/`) | Port (`public/src/`) |
|---|---|
| `core/line.c`, `core/rread.c`, `core/rreadt.c` | `rules.js`: `lines`, `parseRules`, without the checks against broken files |
| `core/ruleset.c` (`initopt`), `core/player.c` (`initopt`) | `rules.js`: `derive` |
| `core/type_piece.c`, `core/type_square.c` | `rules.js`: the types; `can_capture`, `can_occupy` and `can_return` are written out in `engine.js` |
| `core/board.c`: `is_capt`, `do_dtrap`, `do_capture`, `do_captures` | `engine.js`: `isCaptured`, `doubleTrap`, `capture`, `captures` |
| `core/board.c`: `move_unsafe` | `engine.js`: `makeMove` |
| `core/board.c`: `is_repeat` | `engine.js`: `repeatingMove`, worked out once for a position instead of for every move |
| `core/board.c`: `move_legal`, `moves_get`, `moves_get_pos` | `engine.js`: `pieceMoves`, `legalMoves`, `movesOfPiece` |
| `core/board.c`: `movec_get` | `engine.js`: `moveCount`; the remembered place of the king is not needed |
| `core/board.c`: `game_over`, `game_over_escape`, `game_over_captloss` | `engine.js`: `winner` |
| `core/board.c`: `board_init`, `board_copy` | `engine.js`: `newBoard`, `copyBoard` |
| `aim/aiminimax.c`: `escval_walk`, `board_escval_init` | `computer.js`: `escapeValues`, the same numbers from the distance to the nearest way out |
| `aim/algorithm.c`: `evaluate`, `aiminimax_max`, `aiminimax_min` | `computer.js`: `evaluate`, `search` |
| `aim/algorithm.c`: `aiminimax_search`, `aiminimax_command` | `computer.js`: `choose` |
| `core/listm.c`: `swaptofr`, `remove` | the same changes of order with `splice` |
| `uicx/xlib/uixpaint.c`: `paint_img`, `paint_pos`, `paint_board` | `draw.js`: `drawBoard` |
| `uicx/xlib/xlib.c`: the clicks | `main.js`: `choose`, `showMoves` |
| `uicx/uiutil.c`: `computer_move`, `undo_smart_count`; `core/gameutil.c`: undo | `main.js`, `worker.js`: `think`, `undo` |
| `core/gameutil.c` (saving and loading), `core/zhash/`, `uicx/cli*.c`, the console and themes of `uicx/xlib/`, `gleipnir/` | not ported |

The computer's transposition table (`HNEFATAFL_AIM_ZHASH`) is off in the original's build and is not ported.

## Verification

### Rules and computer (executable oracle)

`tools/oracle/oracle.c` is linked with the original's two libraries, built from the untouched sources. It plays games and
writes down, for each position, the board, the side to move, whether the game is over and who won, every legal move in the
original's order, and, when asked, the computer's move. `tools/replay.mjs` plays the same games with the port and stops at
the first difference. `npm run compare` plays, for every rule file:

- random games, with a liking for captures, for moving the king and for going back and forth;
- random games in which the computer is asked from time to time (levels 1 to 3, not 3 on the 19×19 boards);
- games the computer plays against itself after a short random opening, at every level the page offers.

On 2026-12-31, with no difference:

| Run | Games | Positions | Moves played | Legal moves listed | Pieces captured | Answers of the computer |
|---|---|---|---|---|---|---|
| `npm run compare quick` (fewer, shorter games) | 169 of 169 equal | 10,364 | 10,195 | 1,582,761 | 1,305 | 1,226 |
| `npm run compare rules` (random games only) | 300 of 300 equal | 42,593 | 42,293 | 4,836,571 | 3,932 | - |

The long form of `npm run compare`, with more and longer games, was not run.

The beginnings of a few games per rule file are kept in `test/fixtures/` (`tools/fixtures.mjs`), so `npm test` checks the
port against the original without a compiler.

### Drawing (executable oracle, pixel by pixel)

`npm run compare-pictures` builds the original with its X window, opens it on a virtual display, and photographs it on
every rule file at the start, after nine moves, with a piece chosen and with the moves of a piece marked (the clicks are
sent to the original). The port's `drawBoard` draws the same states with the original pictures: **72 of 72 pictures equal,
10,188,800 pixels**. This compares the drawing code, at each rule file's own picture size.

### What is not compared

- The page always uses the 50-pixel pictures and then shrinks or stretches the result to the screen, so what is seen is not
  pixel for pixel the original window where the rule file asked for smaller ones.
- The console under the board, and the red progress line while the computer thinks, which the page draws as its own bar.
- Timing. The port is about two to three times slower than the original on the same machine.
- Rule files other than the 18 that come with the program: the reader is not meant for them.
