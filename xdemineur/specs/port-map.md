# Port map: xdemineur 2.1.1 to JavaScript

Source: `reference/xdemineur-2.1.1/`, extracted from the author's
`xdemineur-2.1.1.tar.gz`. Milestone M1 translated the rules, M2 the window and the mouse.

**Level of verification: 1, executable oracle**, for the rules and `rand()`.
The guards of the three mouse actions are level 3 (transcribed both in the port
and in the oracle's driver, because they live in the X event loop).

## Functions

| C (`demineur.c`) | JavaScript (`public/src/demineur.js`) | Notes |
|---|---|---|
| `demineur_initialize` | `initialize`, `game.newGame` | The linked list of free squares is an array; same draws, same order |
| `demineur_start_timer`, `stop_timer` | `startTimer`, `stopTimer` | A flag; the host gives one `tick()` per second |
| `sigalrm` (`main.c`) | `tick` | |
| `demineur_play` | `play` | Recursive, as in C |
| `demineur_clear` | `clear` | |
| `demineur_hidden`, `_hidden_count`, `_flags`, `_flag_count` | `count` | |
| `demineur_flag_question` | `flagQuestion` | |
| `demineur_won` | `won` | |
| `demineur_end`, `xmalloc` | none | |
| `srand`, `rand` (glibc) | `glibcRand` (`rand.js`) | |

| `xdemineur.c`, event loop | JavaScript | |
|---|---|---|
| Button 1 on a hidden square, released on it | `game.uncover` | `canUncover` |
| Button 3 on a square not uncovered | `game.mark` | `canMark` |
| Button 2 on a satisfied number | `game.chord` | `canClear` |

`xdemineur_square`, `xdemineur_display` and `xdemineur_face`, called by the
rules, are the `host` callbacks.

## Differences from the original, on purpose

| Difference | Origin |
|---|---|
| A lost game is never declared won | Debian patch `endgame`, bug #136372 |
| A new game keeps the `-m` number of mines | Debian patch `optionmines` |

No flood (Debian 1.1 only, unlicensed), no solver, no first-click protection
beyond the original automatic opening.

## The window and the page (M2)

| C | JavaScript | Notes |
|---|---|---|
| `xdemineur_initialize` (window size) | `windowSize` (`view.js`) | |
| `xdemineur_frame`, `frames`, `grid`, `digits`, `counter`, `timer` | same names in `view.js` | |
| `xdemineur_display`, `square`, `square_play`, `face*` | `display`, `square`, `squarePlay`, `face`, `faceDisplay` | |
| `mouse` | `locate` | A grid line is nothing; the face has one pixel more on the right and bottom, as in C |
| `ButtonPress`, `ButtonRelease` | `press`, `release` | |
| `VisibilityNotify` | `visible` | Page hidden or help open |
| `XCopyArea`, `XDrawLine` | `screen.js` | One canvas, whole window |
| `pixmaps/*.xpm` | `pixmaps.js`, written by `tools/make-pixmaps.mjs` | X11 colour names written as RGB |
| `-geometry`, `-m` (`main.c`) | `?geometry=CxR&mines=N` (`options.js`) | Minimum 12x1 (Debian patch `minimal-size`); maximum 100x60 is ours |

Not ported: `q` and `Esc` (quit), `-display`, window placement, the icon.

Added, not in the original: Italian and English page buttons and help, scaling
to the window, a 12x16 field in the menu for phones, touch (tap uncovers or
opens around a number, long press or the "Flag" button marks) and keyboard
(arrows, space or Enter, F, N).

### Pictures

**Level 1.** `npm run frames` builds the original with the three Debian patches
(`endgame`, `optionmines`, `minimal-size`), runs it on a virtual X screen and
plays the scenes of `tools/scenes.mjs` with real button events, a fixed
`time()` for the seed and one `SIGALRM` per second. On 29 December 2026: 41
pictures, no pixel different. `npm test` checks the port against their recorded
hashes. The browser's scaling of the canvas is outside this comparison, and
touch and keyboard have no original to compare with: they were tried in the
desktop app's browser with emulated sizes and synthetic touch events, not on a
real phone.

## How it was checked

`npm run compare` (needs gcc and glibc; on Windows it uses WSL) builds the
original `demineur.c` and `util.c` with `tools/oracle/driver.c`, plays 1200
random games on twelve board sizes on the port, replays the same commands on
the C code and compares after each one the state, the counter, every square and
the list of redraw calls. On 29 December 2026: 191,289 commands, 813 games won,
387 lost, no difference, including eight `rand()` sequences of 400 values. The
unpatched original differs on 5 commands: the lost games it calls won.

`npm test` replays a recorded sample (24 games) without a compiler.
