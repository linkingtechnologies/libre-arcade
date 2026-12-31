# Port map

## Functions

| Original | Port |
|---|---|
| `awele.h` (`AWELE`, constants) | `engine.js` (`initAwele`, constants) |
| `move.c`: `awele_move_hole`, `play1`, `play2`, `play`, `init_awele` | `engine.js`: `moveHole`, `play1`, `play2`, `play`, `initAwele` |
| `alphabeta.c`: `alphabeta`, `think`, `randplay` | `engine.js`: same names; one node per depth instead of allocating them |
| `util.c`: `str2level`, `awele2str`, `str2awele` | `engine.js`: `LEVELS`, `awele2str`, `str2awele` |
| `awelewish.c`: `setlevel`, `computer_play`, `computer_rand_play`, `human_play` | `engine.js`: `setlevel`, `computerPlay`, `computerRandPlay`, `humanPlay` |
| `awelewish.c`: the linked variables `levelname`, `awcur` | `script.js`: `vars.levelname`, `vars.awcur` |
| `srand48`, `lrand48` | `random.js` |
| `xawele`: `awele_get`, `aweletrou`, `drawfeve`, `putfeve`, `putnfeve` | `script.js`: same names |
| `xawele`: `flashtrou`, `affichage_trou`, `affichage_feve`, `undo`, `newgame`, `showplay` | `script.js`: same names; the waits are generators |
| `xawele`: `button1action`, `button2action`, `lasttrou` | `script.js`: `button1action`, `button2action`, `lasttrou`; `holeAt` for "closest thing" |
| `xawele`: `regles`, `rules` | `rules.js` (texts), `index.html` (the window) |
| `xawele`: menus and status bar | `index.html`, `main.js` |
| `util.c`: printing and tree helpers, `awele_put` in the script, `tkAppInit.c` | not used by the program, or only its start-up |

## Verification

### Computer player and rules (executable oracle)

`awelewish.c`, `move.c`, `util.c` and `alphabeta.c` are compiled unchanged (`tools/oracle/build.sh`) and driven command by
command. `node tools/engine-compare.mjs --games 1000`: 1,000 games at all six levels, 98,154 commands, 0 differ. The same
seed gives the same random first move.

### Window (executable oracle)

`tools/oracle/window.py` runs the original script with Tcl/Tk 8.6 and answers its four commands with the original C code.
`node tools/compare.mjs --scripts 200`: 200 scripts, 226,888 screens compared, 0 scripts differ.

Compared at every `update` of the script and after every action: each canvas item (type, coordinates, colours, width, text,
tags), the two capture counters, the status line, the level, the position string and the cursor.

Two adaptations in the harness, none in the script: Windows names Tk's default outline colour `SystemButtonText` (black
under X11), and the level name is copied back only after `setlevel`, which is the only command that changes it.

### Pictures

`tools/oracle/picture.py` copies the original board (three positions) and `draw.js` paints the same ones at 670 by 230. The
differences are one pixel wide, along the edges of the circles (Tk on Windows does not smooth them), except inside the small
box with a number above 9, where the fonts differ.

### Not compared

- Timing: the script's pauses of 100 ms are kept, not measured.
- The look of the menus, of the status bar and of the rules windows. Their texts and actions follow the script.
- The original under X11 and with Tk 4.0: the oracle is Tk 8.6 on Windows.
- Levels Good and Expert in the window scripts (they are covered by the player's comparison).

### Tests kept

`npm test` replays a sample of the recorded games and 40 window scripts without the original.
