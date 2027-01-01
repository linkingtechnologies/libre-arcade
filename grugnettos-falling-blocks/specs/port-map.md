# Port map

This map links the preserved implementation to the JavaScript port.

| Original function/file | Extracted equivalent | Status |
| --- | --- | --- |
| `util.c` `SRandom`, `Random` | `NetrisRandom` | Preserved exactly, same constants (31751, 15437) |
| `shapes.c` shape definitions (turtle-command programs) | `shape`/`fourWay`/`twoWay` builders | Preserved as the same turtle-command representation, not flattened to coordinates |
| `shapes.c` `ShapeIterate` | `shapeIterate` (private) | Preserved |
| `shapes.c` `ChooseOption` | `chooseShape` | Preserved, including weighted-choice form (all weights are 1 in `stdOptions`) |
| `board.c` `GetBlock`/`SetBlock` | `NetrisBoard.getBlock`/`setBlock` | Preserved |
| `board.c` `ShapeFits`/`ShapeVisible` | `NetrisBoard.shapeFits`/`shapeVisible` | Preserved |
| `board.c` `MovePiece`/`RotatePiece`/`DropPiece` | `NetrisGame.movePiece`/`rotatePiece`/`dropPiece` | Preserved, including hard drop not locking immediately |
| `board.c` `ClearFullLines` (from/to compaction scan) | `NetrisBoard.clearFullLines` | Preserved algorithm, not simplified to a shift-down |
| `board.c` `FreezePiece` | `NetrisBoard.freezePiece` | Preserved |
| `game.c` `StartNewPiece` | `NetrisGame.startNewPiece` | Preserved |
| `game.c` `OneGame`'s `E_alarm` case (single-player only) | `NetrisGame.tick` | Preserved: fall, lock, clear, spawn next |
| `game.c` `KT_faster` | `NetrisGame.goFaster`, `NetrisLoop.command` | Preserved: one-way, `speed *= 0.8` cut to a whole number of microseconds; the fall in progress keeps its remaining time |
| `game.c` `OneGame`'s key and pause handling | `NetrisLoop.key`, `command` (`public/src/loop.js`) | Preserved: hard drop restarts the timer only if the piece moved; pause keeps the remaining time |
| `netris.h` `DEFAULT_KEYS` | `KEY_COMMANDS` | Preserved. `s` (spy on the opponent) and `^L` (redraw) have nothing to do here. Arrow keys, `r` and `a` are additions |
| `util.c` `SetITimer` | `IntervalTimer` (`public/src/timer.js`) | Preserved on `setTimeout`, in microseconds |
| `game.c`'s `pieceCount` (incremented per new piece, used to tag robot commands) | `NetrisGame.pieceSerial` | Preserved purpose: distinguishes two spawns of the same piece type for the robot |
| `game.c` `OneGame`'s two-player branches | `NetrisMatch` (`public/src/match.js`) | The rules only, against a computer player in the same page; see [Two players](#two-players) |
| `inet.c` | — | Not ported; requires a network server |
| `robot.c` | — | Not ported; a pipe protocol shell with no playing algorithm of its own |
| `curses.c` `InitScreens` (title line), `InitScreen` (frame), `PlotBlock1`, `PlotUnderline` | `composeScreen` (`public/src/screen.js`) | Preserved: 80x24 cells, `[]` blocks, `==` under the columns of the falling piece |
| `curses.c` `ShowDisplayInfo`, `ShowPause`, `RefreshScreen` (clock) | `composeScreen`, `formatTime` | Preserved, one-player lines only. The seed is `time(0)` in seconds, as `InitUtil` sets it |
| — | `composeBoards` (`public/src/screen.js`) | What the page shows: rows and columns of that screen that hold the boards, cell for cell, with an optional name above each. The texts are not shown |
| `curses.c` `Message`, `sr.c` `PrintGoal` | `MessageLog`, `goalMessage` | Preserved |
| `curses.c` terminal handling and colour pairs | `public/src/ui.js` (canvas) | Replaced. The original names eight terminal colours without defining them; the port uses xterm's on black, and a system monospace font |
| — | Lines under the boards (end of the game, pause, opponent, autopilot), in two languages | Added: the original ends with the program |
| `sr.c` `FindPiece` | `findPiece` | Preserved |
| `sr.c` `RotatePiece1` | `rotatePiece1` | Preserved, including the row0-anchored, height-packed transform |
| `sr.c` `PieceFits` | `pieceFits` (private) | Preserved |
| `sr.c` `SimPlacement` | `simPlacement` (private) | Preserved, including reusing the same from/to compaction scan as `ClearFullLines` |
| `sr.c` `BoardScore` | `boardScore` (private) | Preserved term-for-term (height, holes-times-depth, dependency bitmask, hardFit, topShape, closeToTop) |
| `sr.c` `MakeDecision` | `makeDecision` | Preserved, including starting the drop search from the piece's current row, not the top of the board |
| `sr.c` `main`'s `TimeStamp` handling (`pieceState`) | `NetrisRobot.timeStamp`, driven by `NetrisLoop.serveRobot` | Preserved: one command per TimeStamp, a half-second retry for a move that did not take, run after every event. It stops after 20 commands in one event, so that it cannot freeze the page. Not ported: `sr.c`'s own debug keys (`s`, `v`, `e`, `d`) |

## xtbot (`reference/xtbot/`) to `public/src/xtbot.js`

| Original | Port |
|---|---|
| `shape`, `rotations` (`xtbot.c`) | `XTBOT_SHAPES`, `XTBOT_ROTATIONS` |
| `eval()` (`decide.c`) | `xtbotEval()` |
| `coeff_*` (`decide.c`) | `XTBOT_WEIGHTS` |
| `sticksout()` (`xtbot.c`) | `xtbotPlacement()` answers null |
| `decide()` (`decide.c`) | `chooseXtbotMove()` in `players.js`: same choice among equal ratings in kind, Netris's legal moves instead of its own search |
| `fits()`, `put()`, `make_simkeys()`, `waitfor()` and the protocol | not ported: the engine and `moves.js` do this part |

**xtbot: executable oracle** (`tests/oracle/xtbot.mjs`), see
[`players.md`](players.md).

## Two players

The network (`inet.c`) is not ported: the other player is a computer player in
the same page.

| Original | Port |
|---|---|
| `InsertJunk` (`board.c`) | `NetrisBoard.insertJunk`, `NetrisGame.addJunk` |
| `NP_giveJunk` (`game.c`): the hole is drawn by `Random`, the generator of the pieces | `NetrisGame.addJunk` without a column |
| `linesCleared - (linesCleared < 4)`, sent when more than one row is completed (`game.c`) | `junkFor` |
| Both ends start from the same seed (`game.c`) | `NetrisMatch` |
| `KT_pause` and `NP_pause` stop both; `KT_faster` does nothing with two | `NetrisMatch.key` |
| `KT_toggleSpy` | `NetrisMatch.key`: the other board stays as it was |
| The game ends when either player cannot place a piece (`game.c`) | `NetrisMatch.changed` |
| Second board, "Playing name@host", "The opponent is a robot", status column moved right (`curses.c`) | `composeScreen` with an `opponent` |
| `make_simkeys()` (`xtbot.c`): the waits put among the keys, and the two before the drop | `schedule` (`public/src/pace.js`) |

Kept: the falling piece goes up with the junk and, its cells read without their
sign, looks settled until it next moves. `moves.js` leaves it out of the stack.

Not kept, or added:

- The other board is read directly. The original sends each of its moves as a
  packet and replays it.
- The opponent's pace is xtbot's for every player. The length of one step is
  chosen apart from the opponent (`SPEEDS` in `match.js`): the fall times of
  xtris's levels 4 to 8. The other players never played at this pace.
- In xtbot a wait was also one row of fall. Here gravity runs on its own, so
  the limit on the waits among the keys is counted in rows (`schedule()` in
  `pace.js`; see `players.md`).
- The levels, the choice of the opponent and the choice of the speed are new.
- The autopilot works as in a game for one.

**Executable oracles** (2026-12-31 and 2027-01-01):

- `tests/oracle/junk.mjs`: 300 games, 1,414 arrivals of junk, 10,146 boards, no
  difference. It also showed that the original's square is drawn one row below
  its origin (`shapes.c` fills its fields by hand, out of order): the same on
  screen, now the same inside too.
- `tests/oracle/compare.mjs`: 100 games for two, in which the other player's
  packets come from the input, 23,525 screens and the junk sent, no difference.
  The other board is moved by the packets there, not by a computer player.
- `tests/oracle/pace.mjs`: `make_simkeys()` against `schedule`, 100,000 cases,
  no difference.

Not compared: the timing of a whole match, which the original does not have
against a player of its own kind.

## The other players

Where each comes from, what is ported and how it was checked is in
[`players.md`](players.md). The functions ported are named at the head of each
module in `public/src/ai/`.

## Verification

**The screen, the keys and the timing: executable oracle.** `tests/oracle/compare.mjs` builds the
original's `game.c`, `board.c`, `shapes.c` and `curses.c` with gcc, with the
timer, network, robot process and curses library replaced by stubs, plays the
same inputs on it and on the port, and compares every screen, character and
colour number, and the time of every alarm and key. The timer is a virtual one
under the original's own `SetITimer` calls. Run on 2026-12-31: 100 games,
13,150 screens, no difference. `npm test` repeats the check on screens saved
from the original in `tests/fixtures/screens.json`, so it needs no compiler.

**The autopilot: executable oracle.** The same script builds `sr.c` and sends
it what `game.c` would have sent at each TimeStamp of 20 games: 39,613
TimeStamps and 23,841 commands, no difference.

The screen comparison also covers the rules as far as they show on the screen
(pieces, movement, locking, line clearing, random sequence, the speed line).
Not covered: how punctual a browser's timers are, how `ui.js` receives the
keyboard, and the canvas pixels (font and colour values are not the original's
to define).

**Engine and robot: unit tests** from a reading of the source, plus
hand-computed values for the random-number generator
(`tests/engine.test.mjs`, `tests/robot.test.mjs`).
