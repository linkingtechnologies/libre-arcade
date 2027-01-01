# How old Tetris programs set the speed and the strength of the computer player

Research notes for an article, written on 2027-01-01. The question: when a
person plays against a computer in these games, what slows the computer down,
what makes it stronger or weaker, and does any of them make it err on purpose?

## How to read this

Each statement has one of these marks.

- **[S]** read in the source file itself, on disk.
- **[W]** read on the web through a tool that fetches a page and may summarise
  it. Open the link before quoting.
- **[2]** second hand: one source reporting another.
- **[P]** from a page the maintainer pasted into the work.

"Not found" means not found in the versions and files named here. It does not
mean that no version ever had it.

## At a glance

| Program | A person plays against it | What sets the computer's speed | Can the player change the speed? | Strength setting | Deliberate mistakes |
|---|---|---|---|---|---|
| Netris `sr` (1994-1996) | yes, over the network | nothing of its own: it sends a key, waits to see it done, sends the next | no | none | none found |
| xtbot (1996) | yes, the "bot" button | waits between keys and before the drop; each wait is one fall step of the game's level | through the game's level | none (weights by environment variable) | none found |
| xlockmore (1998) | no, a screen saver | one step per frame, 600 ms by default | the screen saver's delay | none; a level of thinking was on the to-do list | moves at random: there is no player |
| KSirtet 2.2.2 | yes | 10 ms between commands | no | weights of the evaluation | none found |
| KSirtet 3.5.10 | yes | 200 ms between commands | not found | weights, and depth 1 or 2 | none found |
| Atris 1.0.7 (2000) | yes | delay chosen by the player, 1 to 100 | **yes, asked with the opponent** | four computer players | none found; the weakest searches slowly |
| LTris 1.0.19 | yes | drop delay and rotation delay | **yes, the drop delay** | four styles | none found |
| LTris 2.0.4 | yes | drop delay and fall speed of the computer | **yes, both** | three styles | none found |
| NullpoMino | yes | frames between inputs, milliseconds of thinking | **yes, both** | choice of AI class | none found |
| Custom Tetris (2013) | yes | one action every 200 ms | no | none | none found |
| tetrisai (2013) | no: one board, computer or person | moves at once, the drop is animated | no | none | none found |
| Dellacherie, BCTS, El-Tetris | no: ways of rating a board | not part of them | - | - | none |

## Program by program

Paths are under `reference/` unless they are links.

### Netris and `sr`

- [S] `sr.c` sends one command, then waits for the next report of the board. If
  nothing changed it tries again after half a second (`netris/sr.c:464`). The
  half second is a retry, not a pause between successful keys.
- [S] Netris has a "fair robot" option, `-F` (`netris/game.c:389`). The robot is
  then not told when a new piece appears and the falling piece is not marked for
  it (`netris/robot_desc:62`, `:94`). It limits what the robot is told, not how
  fast it acts.
- [S] Both players must use the same fall interval (`netris/game.c:460`, `:493`).

### xtbot

- [S] Nine fall steps, from 1.5 s to 0.08 s (`xtbot/xtbot.c:157`). The level is 5
  until the server sets it (`:159`, `:595`), so the steps belong to the game and
  not to the robot's skill.
- [S] The manual says that against a person the deciding factor is speed, and
  that the robot therefore waits before dropping (`xtbot/xtbot.6:72`). This is
  the clearest statement of intent found.
- [S] Ties between placements are broken at random (`xtbot/decide.c:266`). The
  six weights can be changed with `XTBOT_*` variables (`:294`).

### xlockmore

- [S] Default delay 600000 microseconds (`xlockmore/tetris.c:69`). Adding a
  "level of thinking" was on the to-do list (`:49`). Without a mouse to follow,
  a fall step becomes a random turn or shift one time in four (`:2525`).

### KSirtet

- [S] 2.2.2: the computer is built with `TLAI(0, 10)`, with the comment that the
  times need tuning (`ksirtet/ksirtet/main.cpp`, in the KDE 2.2.2 archive). It
  rates the current piece only; the code for the next one is commented out
  (`ksirtet/common/ai.cpp`). The user can change the weights. Its change log
  announces play against the computer.
- [W] 3.5.10: `AI(0, 200, ...)`, thinking depth 1 to 2 with 2 as default, and a
  random choice written as `p==hasBestPoints && random.getBool()`, which compares
  a score with a yes/no value and looks like a slip. Read at
  [Debian sources](https://sources.debian.org/src/kdegames/4%3A3.5.10-1/).
- The 200 ms that is often quoted belongs to the later version. Libre Arcade
  ports the 2.2.2 player.

### Atris

- [S] Before a game against the computer the player picks the opponent, then "an
  AI delay factor" (`atris.c:1069-1071`, `ai.c:883`). The factor, 1 to 100, is
  the time in milliseconds between two thinking steps; a move is made every five
  steps (`event.c:722-731`, `:1078`).
- [S] Four opponents (`ai.c:819-842`): "Simple Robot", "Lightning", "Aliz" and
  "Double-Think". Simple Robot does nothing on a thinking step unless the clock
  is a multiple of four, and then tries one placement (`ai.c:379`); Lightning
  tries as many as fit in a millisecond. A weak player made by slow search, not
  by wrong moves.
- Source read: `atris_1.0.7.dfsg.1`, Debian. Atris is not in Libre Arcade, for
  licence reasons (`players.md`).
- This is the closest precedent found for choosing opponent and speed apart.

### LTris

- [W] 1.0.19: `cpu_delay = 700`, `cpu_rot_delay = 100`; styles Defensive, Normal,
  Aggressive, Kamikaze; "CPU Drop Delay" from 0 to 2000 ms in the menu. The
  rotation delay is used by the game but is not in the menu. A table of delays by
  level (3500 to 0 ms) is in the code inside a disabled block. Read at
  [Debian sources](https://sources.debian.org/src/ltris/1.0.19-3/src/).
- [S] 2.0.4: "CPU Style" (Defensive, Normal, Aggressive), "CPU Drop Delay" 0 to
  2000 ms with 700 as default, and "CPU Speed" 50 to 300%
  (`src/view.cpp:412-486`, `src/vconfig.cpp:64-66`). The rotation delay is still
  set (`libgame/bowl.c:266`) but never read again.
- [S] The drop delay is the wait before the computer drops faster
  (`libgame/bowl.c:1566`), not a pause between keys. The speed multiplies only
  the fall (`:1573`).
- [S] `libgame/config.c` still says 500 ms; the 2.0.4 program overrides it with
  700. Quoting the first file alone gives the wrong number.
- (File references for 2.0.4 are to the upstream archive; `reference/ltris/`
  keeps only the player.)

### NullpoMino

- [S] The basic AI presses a key only after `aiMoveDelay` frames have passed
  (`nullpomino/BasicAI.java:157`), and its thinking thread sleeps `aiThinkDelay`
  milliseconds (`:662`).
- [W] Both are menu settings of the AI, apart from the choice of AI: move delay
  -1 to 99, think delay 0 to 1000 ms in steps of 10, both 0 by default. See
  [StateConfigAISelect.java](https://raw.githubusercontent.com/nullpomino/nullpomino/4de098dd0b48d991247313d8dba30b9721e6f9d9/nullpomino-core/src/main/java/mu/nu/nullpo/gui/slick/StateConfigAISelect.java).

### Custom Tetris

- [S] The computer that places pieces does one thing (turn, shift or drop) every
  200 ms; the one that chooses pieces looks every 100 ms
  (`custom-tetris/js/game.js:10-11`). Equal placements are picked at random
  (`js/ai.js:34`, `:62`).
- [S] The game has two roles, an attacker who chooses the pieces and a defender
  who places them; either can be a person.

### tetrisai

- [S] Four measures of the board, and it looks at the next piece too
  (`tetrisai/js/ai.js:39`). Netris shows no next piece, so in Libre Arcade it
  rates one piece only.
- [W] It deals pieces from a shuffled bag of seven
  ([random_piece_generator.js](https://github.com/LeeYiyuan/tetrisai/blob/960350ea90d1b4007cfed47c96746c96603e864c/js/random_piece_generator.js)).
  The computer sets column and turn at once and only the drop is animated; a
  person can switch it off and play. No difficulty setting
  ([game_manager.js](https://github.com/LeeYiyuan/tetrisai/blob/960350ea90d1b4007cfed47c96746c96603e864c/js/game_manager.js)).

### Dellacherie, BCTS, El-Tetris

- [P] Dellacherie says he tuned the algorithm by watching it play and changing
  it, without automatic learning, and meant it first as a subject for his
  students (interview in Colin Fahey's Tetris page).
- [2] BCTS is short for "Building Controllers for Tetris Systems"; a variant of
  it won the 2008 Reinforcement Learning Competition (Şimşek, Algorta and
  Kothiyal, [2016](http://proceedings.mlr.press/v48/simsek16.pdf)). The two 2009
  papers by Thiery and Scherrer have **not been read**: their host refused the
  request.
- [W] El-Tetris rates six features with weights found by particle swarm
  optimisation, and looks at one piece
  ([article](https://imake.ninja/el-tetris-an-improvement-on-pierre-dellacheries-algorithm/)).
  It says nothing about speed, difficulty or playing against people.

### Not a player: Bastet

[S] Bastet places nothing. It makes the game harder by choosing the worst next
piece (`bastet/README`). The attacker of Custom Tetris works the same way.

## What studies of people add

- Reaction. Lindstedt and Gray, "The cognitive speed-bump": 30 players, ten of
  world championship level, in a game built for research. For world-level
  players the time from a piece appearing to the first key, at the hardest level
  each completed, was on average 57 ms for pieces that need no turn, 80 ms for
  pieces with two positions and 126 ms for pieces with four. Not comparable as it
  stands with Netris, which is a different game.
- Choice of move. Sibert, Gray and Lindstedt,
  [2015](https://escholarship.org/uc/item/01w2w060): 67 players, 370,131
  placements. Their two best trained controllers picked the same placement as
  the person in 43% of cases for the weakest novice and about 65% for the three
  best experts.
- Making a computer seem human. Kairi Doi, master's thesis, Kochi University of
  Technology, February 2024, in Japanese (read here from machine-extracted
  text). The computer acts 0.25 s late, sometimes sees the piece one column off,
  and cancels incoming junk. It was compared with a computer that adjusts its
  difficulty during play, with 14 players. The players' questionnaires showed no
  significant difference in the tests reported. Of 13 who also watched recordings, all took the old
  computer for a computer, and 8 took the new one for a person. The author
  concludes that in a fast game with two boards, players hardly watch the other
  board, and tuning the win rate matters more than seeming human.

## What can be said

1. Where a person could play the computer, several programs kept **speed apart
   from strategy**: Atris, LTris and NullpoMino give each its own setting. In
   xtris the speed is the game's level and there is one robot. KSirtet lets the
   player change the strategy but, as far as found, not the speed.
2. **No mechanism that makes deliberate mistakes** was found in any program
   read. A weaker computer comes from being slower, searching less or measuring
   less. Random choice between equal moves varies the play; it is not a
   handicap. A delay that is not tied to the fall causes errors: a first
   version of Libre Arcade's Netris counted xtbot's waits in time instead of rows
   of fall, and at the slowest speed some pieces landed before the computer had
   finished moving them (see [`players.md`](players.md#matches-against-you)).
3. Slowing the computer **for the person's sake** is stated outright by xtbot.
4. A different road to difficulty is **choosing the pieces** (Bastet, Custom
   Tetris).
5. Imitating human errors on purpose appears in recent research, with a modest
   measured effect.

## An earlier summary, checked

An AI-written summary of the same question was checked against the above.

| It says | Verdict |
|---|---|
| LTris 1.0.19: 700 ms, 100 ms, Normal, four styles with Kamikaze, 0-2000 ms, a disabled level table | correct [W]. It does not describe 2.0.4, which has three styles, adds a fall speed and no longer reads the rotation delay |
| KSirtet: 200 ms, depth 1 or 2, random condition with a slip | correct for 3.5.10 [W]; not for 2.2.2, the version ported |
| xtbot: nine speeds, initial level 5, waits before dropping | correct [S]; it read 1.14, these notes 1.15. The server sets the level |
| `sr`: 500 ms before trying again | correct [S] |
| xlockmore: 600 ms, one time in four, planned levels | correct [S] |
| tetrisai: four measures, next piece, bag of seven | correct [S][W]. That this explains its modest results here is a guess, not measured |
| Custom Tetris: delays not readable | 200 ms and 100 ms [S] |
| NullpoMino: timers not verified | verified, see above [S][W] |
| BCTS won the 2008 competition | supported second hand [2] |
| No deliberate errors based on a second evaluation | nothing of the kind found |
| Three mechanisms: speed, strategy or depth, choice of algorithm | add a fourth: choosing the pieces |

## Open

- The two 2009 papers on BCTS.
- KSirtet 3.5.10 and LTris 1.0.19 were not read from files on disk.
- Where KSirtet 3.5.10 creates its computer player was not located.
- Nothing here has been measured on people playing Libre Arcade's Netris.
