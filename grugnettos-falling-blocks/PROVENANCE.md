# Provenance

| Layer | Source | Exact revision | License | Treatment |
|---|---|---|---|---|
| Game engine (board, pieces, RNG, single-player rules) | [Netris](https://web.archive.org/web/20110831162119/http://netris.org/) by Mark H. Weaver | 0.52 (upstream tarball timestamped 13 Aug 2003; `game.c`'s own CVS `$Id$` tag shows the underlying code last changed 16 May 1999) | GPL-2.0-or-later | Preserved unmodified in `reference/netris/`; ported line-by-line to JavaScript in `public/src/engine.js` |
| Autopilot heuristic (`sr.c`, "a sample robot for Netris") | same source, by the same author | same tarball; `sr.c`'s own `$Id$` tag shows 9 Feb 1996 | GPL-2.0-or-later | Preserved unmodified in `reference/netris/`; ported function-for-function to `public/src/robot.js`, with only the pipe-protocol I/O layer replaced by direct calls into the engine — see `specs/port-map.md` |
| The screen (characters, layout, status lines) | same source, `curses.c` | same tarball | GPL-2.0-or-later | Preserved unmodified in `reference/netris/`; its 80x24 layout is rebuilt in `public/src/screen.js`; the page shows the boards of it, without its texts |
| Keys and timing (`game.c`, `netris.h`, `util.c SetITimer`) | same source | same tarball | GPL-2.0-or-later | Ported to `public/src/loop.js` and `timer.js` |
| Rules and screen of the game for two (`game.c`, `board.c`, `curses.c`) | same source | same tarball | GPL-2.0-or-later | Ported to `public/src/match.js`, `engine.js` and `screen.js`, without the network |
| The opponent's pace | `make_simkeys()` in `xtbot.c` of xtris by Roger Espel Llima | 1.15, as below | GPL-2.0-or-later | Ported to `public/src/pace.js` |
| Autopilot `xtbot` | `decide.c` and `xtbot.c` of xtris by Roger Espel Llima | 1.15, as packaged by Debian (1.15-9) | GPL-2.0-or-later (the README: "either version 2 of the License, or (at your option) any later version") | Preserved unmodified in `reference/xtbot/`; `eval()` and the piece table ported to `public/src/xtbot.js` |
| Board features for the Dellacherie and BCTS players | [PyTetris](https://github.com/janmaltel/pytetris) by janmaltel, after Thiery and Scherrer (2009) | commit `a60475c89ed0fd9666c6e0f1df42c63f62a5b2aa` | MIT | Definitions rewritten in `public/src/features.js`, which keeps the MIT notice |
| The two weight sets | Pierre Dellacherie (2003); Thiery and Scherrer, BCTS (2009) | as printed in Şimşek, Algorta and Kothiyal, [*Why Most Decisions Are Easy in Tetris*](http://proceedings.mlr.press/v48/simsek16.pdf) (2016) | published numbers | `public/src/players.js` |
| Player `xlock` | `tetris.c` of [xlockmore](https://www.sillycycle.com/xlockmore.html), Jouk Jansen, Q. Alex Zhao, David Bagley | 5.91 | permissive notice in the file | `reference/xlockmore/`; `public/src/ai/xlock.js` |
| Player KSirtet | KSirtet, Eirik Eng and Nicolas Hadacek | KDE games 2.2.2, Debian's `kdegames_2.2.2.orig.tar.gz` | GPL-2.0-or-later, stated in the program's `ksirtet/LICENSE` (its source files carry no header) | `reference/ksirtet/`; `public/src/ai/ksirtet.js` |
| Player LTris | `cpu.c` of LTris, Michael Speck | 2.0.4, Debian's `ltris_2.0.4.orig.tar.gz` | GPL-2.0-or-later | `reference/ltris/`; `public/src/ai/ltris.js` |
| Player NullpoMino | [NullpoMino](https://github.com/nullpomino/nullpomino), `BasicAI` by NullNoname | commit `4de098dd0b48d991247313d8dba30b9721e6f9d9` | BSD-3-Clause | `reference/nullpomino/`; `public/src/ai/nullpomino.js` |
| Player El-Tetris | [Islam El-Ashi's article](https://imake.ninja/el-tetris-an-improvement-on-pierre-dellacheries-algorithm/) (2011) | read 2026-12-31 | published method and numbers; the author's AGPL program is **not** included | `public/src/ai/eltetris.js`, written here, GPL-3.0-or-later |
| Player tetrisai | [tetrisai](https://github.com/LeeYiyuan/tetrisai), Yiyuan Lee | commit `960350ea90d1b4007cfed47c96746c96603e864c` | MIT | `reference/tetrisai/`; `public/src/ai/tetrisai.js` |
| Player Custom Tetris | [custom-tetris](https://github.com/ondras/custom-tetris), Ondrej Zara | commit `0e7101ab2c80a872c64152e5b60b949e7b0c978b` | BSD-3-Clause | `reference/custom-tetris/`; `public/src/ai/custom.js` |
| Bastet's piece chooser | Bastet, Federico Poloni | 0.43.2, Debian's `bastet_0.43.2.orig.tar.gz` | GPL-3.0-or-later | `reference/bastet/`; `public/src/ai/bastet.js` |
| Move search and the two players themselves | this repository | — | GPL-3.0-or-later | New code: `public/src/moves.js` and `players.js` |
| Painting on a canvas, keyboard input, page; arrow keys, restart and autopilot switch | this repository | — | GPL-3.0-or-later | New code. The colour values and the font are choices of this port: the original uses whatever the terminal provides |

The frozen upstream tree in `reference/netris/` retains its original GPL-2.0-or-later license and copyright notices unmodified. The port exercises that license's "or later" permission to distribute this project as a whole under GPL-3.0-or-later; see [`LICENSE`](LICENSE) and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

## What was not ported, and why

- **`inet.c`** (TCP two-player play) — requires a network server. The rules of the game for two are played against a computer player instead.
- **`robot.c`** — not an AI opponent. It is a line-based pipe protocol for driving Netris from an external process; it contains no play-selection algorithm of its own to preserve.
- **`curses.c`'s terminal handling** (termcap, curses, keyboard reading) — a browser has no terminal. What it draws is ported.

None of this is a "faithful port, improved" — it is scope the browser environment cannot meaningfully carry over. The rules — spawn point, falling, locking, line clearing, the exact RNG, and the deliberate absence of scoring or automatic speed-up — are preserved exactly, and so is `sr.c`'s decision heuristic, now reachable in-game as the autopilot (press `a`) instead of only through `robot.c`'s external pipe.
