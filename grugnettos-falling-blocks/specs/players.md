# Autopilot players

The autopilot has eleven players. Before a game, under "Advanced options", the
computer can be let play for you, with the player of your choice. In a game for
one, "Difficult pieces" changes who deals them.

| Player | Where it comes from | Module | Checked |
|---|---|---|---|
| `sr` (default) | `sr.c`, Mark H. Weaver, 1994-1996 | `robot.js` | executable oracle |
| xtbot | xtris, Roger Espel Llima, 1996 | `xtbot.js` | executable oracle |
| xlock | xlockmore's tetris mode, Jouk Jansen and others, 1998 | `ai/xlock.js` | reading of the source |
| KSirtet | KDE games 2.2.2, Nicolas Hadacek and Eirik Eng | `ai/ksirtet.js` | executable oracle |
| LTris | LTris 2.0.4, Michael Speck, 2001 | `ai/ltris.js` | executable oracle |
| Dellacherie | Pierre Dellacherie, 2003 | `features.js` | numbers of PyTetris |
| BCTS | Thiery and Scherrer, 2009 | `features.js` | numbers of PyTetris |
| NullpoMino | NullpoMino's `BasicAI`, NullNoname, 2010 | `ai/nullpomino.js` | executable oracle |
| El-Tetris | Islam El-Ashi, 2011 | `ai/eltetris.js` | executable oracle |
| tetrisai | Yiyuan Lee, 2013 | `ai/tetrisai.js` | executable oracle |
| Custom Tetris | Ondrej Zara | `ai/custom.js` | executable oracle |
| Bastet (`b`, deals pieces) | Federico Poloni, 2005-2009 | `ai/bastet.js` | executable oracle |

The paths are under `public/src/`. Only `sr` ever played Netris. The others come
from other games or are ways of rating a board; for all of them the link to the
game (which of Netris's legal moves to play) was written for this port.

"Executable oracle" means that the original's own code is built and run on the
same boards and its answers are compared with the port's. It says that the
**rating and choice** are the original's, not that the player behaves here as it
did at home: each game has its own rotations, spawn and rules.

## What all of them share

- **Moves.** Only what Netris allows: rotate and shift at the height where the
  piece is, then drop. No wall kicks. Sliding under an overhang after the drop
  is possible in the game; only NullpoMino searches such moves, as it does at
  home.
- **Sight.** Like `sr`, a player plans nothing until the whole piece is on the
  visible board. The one exception is the opponent of a match, for a piece that
  comes to rest before that (see [matches](#matches-against-you)); the autopilot
  keeps to the rule.
- **One piece.** Netris shows no next piece, so none is used.
- **Ties.** Where the original draws at random, the port chooses in a fixed way
  (a scramble of the piece number, or the first of the equals), so that a game
  can be replayed.

## xtbot

xtbot drops the piece where the board rates highest, with six measures and
weights that its author obtained with a genetic algorithm:

| Measure (`decide.c`) | What it counts | Weight |
|---|---|---:|
| frontier | sides of empty cells that touch a filled cell or a wall | -260 |
| max_height | row of the highest filled cell, **counted from the top** | -110 |
| holes | empty cells with a filled cell somewhere above | -450 |
| yy | row where the piece lands, counted from the top | +290 |
| pit | slots three or more deep, by depth | -190 |
| e_holes | holes, heavier the more rows lie on top of them | -80 |

Kept as the original has them, though they look like mistakes:

- `max_height` is a row number from the top, so with a negative weight a taller
  pile rates **higher**.
- The slot measure tests `j < 19` where the pit has 10 columns: to the right of
  the last column it reads the first cell of the row below. The one read past the
  end of the array cannot change the result.

### How xtbot was checked

The reference is the original code itself (`reference/xtbot/`), not a reading of
it. `node tests/oracle/xtbot.mjs` compiles `xtbot.c` and `decide.c` unchanged
with `xtbot_oracle.c`, redirecting only `my_rand()` so that every equally rated
choice can be asked for.

- 20,000 generated boards, 453,983 ratings: every rating and every possible
  choice of `decide()` is the port's.
- 20 games, 60,000 moves in all: the same move each time.
- No differences. The comparison was tried on a deliberately altered port (the
  wall put right, completed rows not skipped, a shorter hole reach) and reported
  each.
- `tests/xtbot.test.mjs` repeats it on 200 boards, 4,503 ratings and 2,100 moves
  saved from the original.

Run by itself (`xtbot -test`, gcc 12 on Linux, 2026-12-31) the original cleared
59,171 rows on average in 16 games; its author wrote of about 50,000.

### What differs in this game

- The moves are Netris's (see below). xtbot tries every column and rotation as if
  it could get there, then sends keys and lets refused ones go.
- xtbot waits between its keys and before it drops, so that people can keep up.
  As your autopilot and in the tournament it does not; in a match against you it
  does, and so does every opponent (see [Matches against you](#matches-against-you)).
- Ties: xtbot picks at random; here a fixed scramble of the piece number picks.
- If every move sticks out of the top, the piece is just dropped.
- Its "bot" level, the `XTBOT_*` environment variables and its protocol are not
  ported.

## Dellacherie and BCTS

### Features and weights

For every legal move of the falling piece the board that would be left is rated
by a weighted sum. The move with the highest sum is played.

| Feature | Definition used here | Dellacherie | BCTS |
|---|---|---:|---:|
| Landing height | middle row of the piece, the floor row being 0, before rows are removed | -1 | -12.63 |
| Eroded piece cells | rows completed times cells of the piece removed with them | +1 | +6.60 |
| Row transitions | filled/empty changes along the rows, both walls filled, empty rows included | -1 | -9.22 |
| Column transitions | the same up the columns, the floor filled and the sky empty | -1 | -19.77 |
| Holes | empty cells with a filled cell somewhere above | -4 | -13.08 |
| Cumulative wells | empty cells with both neighbours filled, covered or not; a run counts 1+2+3+... | -1 | -10.49 |
| Hole depth | filled cells above each hole, added up | 0 | -1.61 |
| Rows with holes | rows holding at least one hole | 0 | -24.04 |

The definitions are those of `tetris/board.py` of
[PyTetris](https://github.com/janmaltel/pytetris) (MIT), commit
`a60475c89ed0fd9666c6e0f1df42c63f62a5b2aa`, rewritten in JavaScript. The weights
were read in Table form in Şimşek, Algorta and Kothiyal, *Why Most Decisions Are
Easy in Tetris* (2016). The two papers of Thiery and Scherrer
(`10.3233/ICG-2009-32102` and `-32104`) were **not** read: their host refused the
automated requests.

Code from Colin Fahey's *Standard Tetris* and from MDPTetris is not used. Fahey's
C++ had been read earlier, while looking at its licence; none of it was copied.

### Differences from the published players

- **Ties.** The first of the equally rated moves is played (fewest commands,
  then rotate, left, right), so that a game can be replayed. PyTetris picks one
  at random. Dellacherie had a priority rule of his own for ties, which is not
  implemented: we have no source for it that we may use.
- **End of the game.** Netris ends when a new piece cannot appear; a filled cell
  above row 20 does not end it, and the players do not treat it specially.
- **Wells.** A survey (Algorta and Şimşek, 2019) describes a well cell as one
  that can be reached from above. PyTetris, followed here, counts covered cells
  too.

### How they were checked

- `tests/features.test.mjs`: each feature on small boards counted by hand, and
  the eight numbers against PyTetris's own for 2,696 placements on 120 boards (42
  of them completing rows): no differences.
- `tests/oracle/features_oracle.py` makes those cases from a PyTetris checkout.
  numba is replaced by a stub, so PyTetris's source runs as plain Python.
- `tests/players.test.mjs`: on low boards the moves found are exactly PyTetris's
  placements; every command is accepted by the game and every piece ends where
  it was meant to; the same seed gives the same game.

## The other players

For each: what it does, what is kept or different, and how it was checked. Every
executable oracle is in `tests/oracle/`; `--write` saves its answers in
`tests/fixtures/`, which `tests/ports.test.mjs` replays without a compiler. The
runs below are of 2026-12-31 and found no difference.

### xlock: it does not play

xlockmore is a screen saver. Its tetris mode has **no computer player**: once per
fall step it moves at random (one time in four: rotate half of those, else left
or right). "Do always the best move possible" is a line of its own to-do list.
It is included because it was asked for, and it clears next to nothing.

- Source: `tetris.c` of xlockmore 5.91, permissive notice.
- Checked by reading only: the rule is four lines. The random numbers are not the
  C library's.

### KSirtet

Rates a board by three of its measures, the ones switched on by default: +50 for
each full line, -2 for the height of the pile, -2 for each hole. The other three
(peak to peak, mean height, spaces) are off.

- Kept: it tries one rotation more than the piece has, only as many columns as
  the unrotated piece could use, and a rotation that would stick out of the top
  is refused, as at its own spawn row (the well is 22 rows).
- This is the player of KDE 2.2.2 with its defaults. The one in later KDE
  releases is reported to weigh more measures and to look two pieces ahead; it
  has not been read or ported, and nothing said here is about it.
- 3,000 boards, 21,000 choices, every score of every try. The harness declares
  KSirtet's classes without Qt and KDE and pastes its functions unchanged into
  them. `ksirtet/common/ai.cpp` is the player.

### LTris

Its default ("normal", not "modern") computer player: lines +13, holes -28,
slope -2, abyss -7, blocks -4, over every column and rotation.

- LTris can also hold a piece and look at the next one; neither exists here.
- 3,000 boards, 21,000 choices, 720,000 ratings. `cpu.c` compiled unchanged.

### NullpoMino

`BasicAI`: adds points for touching neighbours and for low placements, takes them
away for new holes, lids and slots, and slides or turns the piece after the drop.

- Kept: a quirk by which the touching neighbours are always measured with the
  piece **unrotated**; and when nothing rates above zero it makes for the left
  wall. It is a weak player here, partly because of these.
- Netris turns a piece about another point, so a turn after the drop is made only
  if it ends where NullpoMino expects. Its wall kicks and T-spins do not apply.
- 3,000 boards, 21,000 choices. `Field`, `Piece` and `Block` compiled unchanged
  and `BasicAI`'s search cut out of it, with stand-ins for the engine.

### El-Tetris

Six measures with weights found by particle swarm optimisation, published in
[the author's article](https://imake.ninja/el-tetris-an-improvement-on-pierre-dellacheries-algorithm/).

- The author's program (https://github.com/ielashi/eltetris, commit `55fce0c`) is
  **AGPL-3.0-or-later**, so none of it is in this repository. `eltetris.js` is
  written from the article; the program was read for what the article leaves out
  (how wells are added up, the ceiling, which of equals wins).
- 3,000 boards, 21,000 choices, run against a checkout of the program.

### tetrisai

Four measures (total height, lines, holes, bumpiness) with weights found by a
genetic algorithm.

- The original also looks at the next piece; here it cannot, so it plays with one.
- 3,000 boards, 21,000 choices. Its JavaScript run unchanged. MIT, commit
  `960350e`.

### Custom Tetris

The computer "defender" of a game in which one side chooses the pieces and the
other places them: 20 for each hole, plus the height, the cells, the steepest and
the total slope and the weight of the cells by height.

- 3,000 boards, 21,000 choices, with every equally good move. Its JavaScript run
  unchanged. BSD 3-Clause, commit `0e7101a`.

### Bastet: bad pieces

"Bastard Tetris" does not place pieces, it **chooses** them: for each of the
seven it finds the best place there is, and hands out the one whose best is
worst (four times in five; else the second or third worst). "Difficult pieces" turns
it on, for a person or for any autopilot.

- This is its mode without a preview, Netris showing none.
- Its search uses Bastet's own rotations and slides, which reach places Netris
  does not. Kept, with a quirk of its rating: the free cells under the skyline it
  meant to count are never counted.
- 3,000 boards, 21,000 scores and the picks. Its C++ compiled unchanged, Boost
  and curses stood in for. GPL-3.0-or-later.

## Matches against you

Each piece of the opponent is played as xtbot's `make_simkeys()` would: waits
are put among its keys, never two in a row, and two more come before the drop.
Each wait is one step.

xtbot's wait is one row of fall, since the loop that types the keys is also the
loop that lets the piece fall (`reference/xtbot/xtbot.c:825`). Here a wait is a
length of time and the piece falls every 0.3 s whatever that length is, so the
limit is kept in rows. The waits among the keys may cost at most the empty rows
less four: there are `floor((empty - 4) * 0.3 / step)` of them at most, and never
more than the keys less one. With a step of 0.3 s this is xtbot's own rule, and
the comparison with `make_simkeys()` is made that way.

The opponent (by level) and the length of a step are chosen apart. The menu calls the
step the opponent's reflexes (`SPEEDS` in the code).
Each cell below: seconds a piece, rows cleared a minute, games lost out of 5.

| Player | Very slow, 0.7 s | Slow, 0.5 s | Medium, 0.35 s | Quick, 0.2 s | Lightning, 0.12 s |
|---|---|---|---|---|---|
| KSirtet | 3.00 s, 4.9, 5 | 2.45 s, 6.1, 5 | 1.94 s, 7.6, 5 | 1.38 s, 10.7, 5 | 1.06 s, 14.0, 5 |
| Custom Tetris | 3.37 s, 6.5, 0 | 2.66 s, 8.4, 0 | 2.05 s, 10.8, 1 | 1.44 s, 15.8, 1 | 1.09 s, 20.9, 2 |
| tetrisai | 3.36 s, 6.5, 0 | 2.62 s, 8.7, 0 | 2.04 s, 11.4, 0 | 1.43 s, 16.2, 0 | 1.07 s, 21.8, 0 |
| sr | 3.44 s, 6.2, 2 | 2.73 s, 7.9, 2 | 2.11 s, 10.3, 2 | 1.45 s, 15.2, 2 | 1.09 s, 20.4, 3 |
| NullpoMino | 2.95 s, 6.5, 4 | 2.47 s, 7.9, 4 | 1.99 s, 10.0, 4 | 1.42 s, 14.1, 4 | 1.08 s, 19.3, 4 |
| xtbot | 3.53 s, 6.5, 0 | 2.78 s, 8.4, 0 | 2.11 s, 11.1, 0 | 1.45 s, 16.3, 0 | 1.09 s, 21.7, 0 |
| Dellacherie | 3.52 s, 6.5, 0 | 2.72 s, 8.5, 0 | 2.09 s, 11.1, 0 | 1.44 s, 16.4, 0 | 1.09 s, 21.9, 0 |
| LTris | 3.48 s, 6.5, 0 | 2.75 s, 8.4, 0 | 2.11 s, 10.9, 0 | 1.45 s, 16.3, 0 | 1.09 s, 21.6, 0 |
| El-Tetris | 3.53 s, 6.4, 0 | 2.75 s, 8.4, 0 | 2.11 s, 11.0, 0 | 1.45 s, 16.3, 0 | 1.09 s, 21.7, 0 |
| BCTS | 3.58 s, 6.5, 0 | 2.79 s, 8.3, 0 | 2.12 s, 11.1, 0 | 1.45 s, 16.3, 0 | 1.09 s, 21.7, 0 |

Measured on 2027-01-01: 5 seeds, up to 600 simulated seconds, against a board
that is kept empty, so no junk arrives. These are the computer's own numbers.
Nothing here says how a person fares.

- The number of waits among the keys is
  `max(0, min(floor((E - 4) * 0.3 / S), L - 1))`, for `E` empty rows, `L` keys
  and a step of `S` seconds.
- **The waits never make a piece miss.** Typing starts when the piece has just
  come wholly into sight, its top at the top of the board. The waits cost at most
  `E - 4` rows of fall and a piece is at most 4 rows tall, so the last key is
  typed while the whole piece is still above the highest occupied row. Junk does not change this: its rows lift the falling
  piece with the pile. (This is reasoning on the code; the duels below agree.)
- A first version counted the waits in time: 0.4% to 3.1% of the pieces landed
  too soon at "Very slow", and Custom Tetris lost all five games there.
- The two waits before the drop come after the keys, so they misplace only what
  is typed after a drop: NullpoMino slides some pieces once they are down, and
  loses that when the piece lands by itself during the waits. Without the two
  waits rows a minute would rise by about 30% at "Lightning" and 65% to 90% at
  "Very slow".
- With a high pile there are few waits among the keys or none, and the keys go in
  a burst, as xtbot's did. At the slow speeds this starts earlier than at the
  fast ones.
- Rows a minute grow with the speed, and with them the junk that can be sent.
- The step lengths are the fall times of xtris's levels 4 to 8, chosen for this
  port, not calibrated. The order of the levels follows the tournament below.
- `sr` gives one key and looks again; here it is first run on a copy of the game
  to have all its keys.
- NullpoMino's moves after the drop are made with the drop.
- `xlock` is not paced: it already moves once for each row its piece falls.

### Duels in real time, with junk

`node scripts/pace-duels.mjs`, 2027-01-01: every paced player against every
other, 3 seeds, at each of the five speeds (675 duels, 218,119 pieces).

- **Twelve pieces** landed somewhere else than chosen, or with keys left, all of
  them NullpoMino's slides after the drop. None of the other players had one,
  with a low or a high pile, with or without junk arriving.
- With all the keys typed as soon as the piece is seen, and the drop at its usual
  time (`--control`), every number is the same. The waits among the keys change
  what you see, not what happens.
- So a computer player that loses has, as a rule, chosen badly: its keys went
  where it meant them to.
- **A piece that comes to rest before it is wholly in sight is played where it
  is**, by every opponent but `sr`, which waits to see it whole as `sr.c` does.
  Only `sr` left pieces without a key: 25, each among the last three of a lost
  game.
- Before this rule every opponent waited, and 375 pieces of 211,218 got no key.
  Against that version, on the same seeds, 12 of the 675 duels end otherwise and
  270 last longer.

### The tournament again, in real time

`node scripts/pace-duels.mjs --arena 50`, 2027-01-01: 50 games for every pair,
2,250 duels at each speed. Unlike the [tournament](#tournament) below, each
piece takes its time, so a player that needs fewer keys places sooner and sends
junk sooner. Points of 450; the first column is the piece-by-piece tournament on
20 rows, without its 50 points against `xlock`.

| Player | Piece by piece | Very slow | Slow | Medium | Quick | Lightning |
|---|---:|---:|---:|---:|---:|---:|
| BCTS | 379 | 340.5 | 357.5 | 365 | 372 | 381.5 |
| El-Tetris | 369 | 347 | 351 | 356 | 358 | 364.5 |
| LTris | 339 | 338 | 343.5 | 321.5 | 331 | 334 |
| Dellacherie | 325 | 327.5 | 330 | 347 | 335 | 349.5 |
| xtbot | 253 | 266 | 266.5 | 265 | 255 | 244 |
| NullpoMino | 176 | 174.5 | 165 | 178 | 155 | 159 |
| sr | 139 | 147.5 | 133.5 | 141 | 147 | 135 |
| tetrisai | 132 | 154 | 151 | 141.5 | 149.5 | 137.5 |
| Custom Tetris | 114 | 128 | 128 | 107 | 114.5 | 118 |
| KSirtet | 24 | 27 | 24 | 28 | 33 | 27 |

- **The groups are the same at every speed**: BCTS, El-Tetris, LTris and
  Dellacherie; then xtbot; then NullpoMino, `sr`, tetrisai and Custom Tetris
  close together; KSirtet last. The delays give no reason to change the levels.
- The order inside the first group moves. At "Very slow" El-Tetris passes BCTS,
  and LTris, which places soonest of the four there (2.98 s a piece against
  3.15 to 3.24), comes close to BCTS. Differences of about 20 points can be
  chance.
- NullpoMino, which shares the "Intermediate" level with xtbot, scores with the
  group below it, as it did piece by piece (against it xtbot takes 33.5 to 38
  points of 50). This is a question about the levels, not about the delays;
  nothing was changed.
- Games stopped at 900 simulated seconds, half a point each: 377 of 2,250 at
  "Very slow", 28 at "Lightning".
- This says nothing about how hard each speed is for a person: both sides of a
  duel have the same one.

How other programs set speed and strength is in [`pacing.md`](pacing.md).

## Left out

- **Atris** (Alizarin Tetris, Weimer and Wagstaff, 2000). It has a computer
  player, but its files state no "or later": the licence text is the GPL version
  2, and Debian's copyright file both names version 2 and quotes a Library GPL
  "or later" notice that the upstream change log says was a mistake. By the rules
  of this collection that is GPL-2.0-only, which cannot join a GPL-3 program.
- **Colin Fahey's Standard Tetris**: licence not settled.
- **MDPTetris** (the program of Thiery and Scherrer, with their 28-weight BDU
  player): **no go**, on licence. Checked at commit
  `5cc08157b75438085577fd5da0e47178a1506738` of
  https://github.com/brunoscherrer/mdptetris: `LICENSE` holds the GPL version 3
  and `COPYING` the GPL version 2, with nothing conclusive about "or later" for
  the original code; and `src/cmaes.c`, a third party's file (Nikolaus Hansen),
  is under version 2 only, with no permission to move to version 3. No code or
  data of it is here. The `bcts` player, by the same authors, is not derived
  from it.

## Benchmark

Run with `node scripts/benchmark.mjs 20 5000` on 2026-12-31. 20 games for each
player on seeds 1-20, stopped at 5,000 pieces. Netris keeps no score.

Netris's own pieces:

| Player | Games lost | Lines, mean | Lines, median | Lines, worst | Pieces, mean | Refused moves | ms per piece | Game time, mean |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Dellacherie | 0 | 1,998 | 1,998 | 1,995 | 5,000 | 0 | 0.33 | 46 min |
| BCTS | 0 | 1,998 | 1,998 | 1,996 | 5,000 | 0 | 0.31 | 46 min |
| El-Tetris | 0 | 1,998 | 1,998 | 1,996 | 5,000 | 0 | 0.38 | 46 min |
| xtbot | 1 | 1,938 | 1,998 | 800 | 4,852 | 0 | 0.95 | 45 min |
| LTris | 7 | 1,599 | 1,995 | 131 | 4,014 | 0 | 1.38 | 37 min |
| tetrisai | 17 | 764 | 573 | 7 | 1,943 | 0 | 0.26 | 18 min |
| sr | 17 | 490 | 178 | 35 | 1,255 | 9 | 0.49 | 15 min |
| Custom Tetris | 19 | 310 | 194 | 18 | 811 | 0 | 0.63 | 7 min |
| NullpoMino | 20 | 104 | 56 | 9 | 298 | 0 | 0.76 | 3 min |
| KSirtet | 20 | 38 | 31 | 3 | 132 | 0 | 0.96 | 1 min |
| xlock | 20 | 0 | 0 | 0 | 13 | 29 | 0.01 | 1 min |

Even pieces (a generator that exists only in the benchmark):

| Player | Games lost | Lines, mean | Lines, median | Lines, worst | Pieces, mean | Refused moves | ms per piece | Game time, mean |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Dellacherie | 0 | 1,997 | 1,998 | 1,995 | 5,000 | 0 | 0.46 | 46 min |
| BCTS | 0 | 1,998 | 1,998 | 1,997 | 5,000 | 0 | 0.41 | 46 min |
| El-Tetris | 0 | 1,998 | 1,998 | 1,996 | 5,000 | 0 | 0.55 | 46 min |
| xtbot | 0 | 1,998 | 1,998 | 1,996 | 5,000 | 0 | 0.58 | 46 min |
| LTris | 5 | 1,753 | 1,997 | 82 | 4,398 | 0 | 1.24 | 41 min |
| tetrisai | 18 | 785 | 656 | 65 | 1,997 | 0 | 0.30 | 19 min |
| Custom Tetris | 20 | 219 | 245 | 36 | 586 | 0 | 0.92 | 5 min |
| sr | 20 | 177 | 139 | 8 | 479 | 12 | 0.30 | 6 min |
| NullpoMino | 20 | 109 | 106 | 13 | 312 | 0 | 1.16 | 3 min |
| KSirtet | 20 | 33 | 24 | 4 | 119 | 0 | 0.37 | 1 min |
| xlock | 20 | 0 | 0 | 0 | 13 | 36 | 0.00 | 1 min |

- Netris's generator (`util.c`'s `Random`) **repeats its pieces after 150 at
  most**, and its shares of the seven pieces are uneven. Results with it say
  little about play on random pieces. See [the generator](#the-generator).
- "Game time" is the time the game's own clock would have shown. Decision times
  are from one desktop computer.
- A refused move is a command the game did not carry out. `sr` sends one now and
  then and tries again, as the original does; `xlock` moves without looking.
- At 5,000 pieces the first four cannot be told apart.

### The generator

`node scripts/generator.mjs`, 2027-01-01. The generator holds one number below
32,767, and `SRandom` keeps the seed modulo 31,751.

| Cycle length | 150 | 50 | 30 | 15 | 2 | 1 |
|---|---:|---:|---:|---:|---:|---:|
| Seeds of 31,751 | 30,522 | 1,018 | 176 | 29 | 5 | 1 |

- 96% of the seeds give a cycle of 150, the others a shorter one. **Seed 4396
  deals the same piece forever.** The original takes a seed with `-s`; this was
  computed from its arithmetic and checked on the port, not run on the original.
- In a game for two, junk draws its column from the same generator, so the pieces
  that follow move along the cycle and do not repeat as regularly.

`sr` on 200 seeds, at most 5,000 pieces, rows cleared:

| Pieces | Mean | Median |
|---|---:|---:|
| The original generator | 516 | 257 |
| Its shares, without repeating | 364 | 245 |
| Repeating every 150, even shares | 408 | 273 |
| Even shares, without repeating | 272 | 189 |

- `sr` does better with the original generator than with even pieces, and the
  repetition and the uneven shares each play a part. The two effects do not add
  up.
- The 20 seeds of the table above give a wider gap (means 490 and 177): too few
  games to state its size.

## Tournament

`node scripts/tournament.mjs` on 2026-12-31: 50 games, seeds 1-50, at most 5,000
pieces each. Every player is dealt the **same pieces**, from an even generator.

- **Alone**, until it loses, on a board of 10 rows and on the original's 20. On 10
  rows a game is lost when something stays above the 10th row once a piece has
  locked. The 20-row runs are of 2027-01-01 (`--alone`, which leaves the duels
  out).
- **Duels**, every player against every other (500 games for each), with the junk
  of Netris's two-player game: 2, 3 or 4 rows completed at once send 1, 2 or 4
  rows, each with one hole. Played on 10 rows, and on the original's 20, where
  the game ends as the original's does.

How it differs from two people at Netris:

- A duel goes piece by piece, not in real time: both place their n-th piece, then
  the junk of both arrives. How fast a player is does not count.
- In Netris the hole of a junk row is drawn by the generator of the pieces, so
  taking junk changes what comes next. Here the holes have a generator of their
  own, and both keep the same pieces.
- A player that rates moves chooses as the piece appears. On 10 rows it is not
  offered a move that loses while others exist; `sr` and `xlock`, which play with
  their own keys, have no such help. Each was written for 20 rows.
- Every game ended before the limit of pieces.

### Duels on 20 rows, the original board

| Place | Player | Points of 500 | Junk rows sent | Junk rows taken |
|---:|---|---:|---:|---:|
| 1 | BCTS | 429 | 8,637 | 7,639 |
| 2 | El-Tetris | 419 | 8,583 | 7,287 |
| 3 | LTris | 389 | 7,799 | 4,986 |
| 4 | Dellacherie | 375 | 8,213 | 8,225 |
| 5 | xtbot | 303 | 6,910 | 8,238 |
| 6 | NullpoMino | 226 | 5,340 | 3,390 |
| 7 | sr | 189 | 3,802 | 4,643 |
| 8 | tetrisai | 182 | 3,721 | 5,897 |
| 9 | Custom Tetris | 164 | 3,238 | 4,728 |
| 10 | KSirtet | 74 | 1,709 | 2,759 |
| 11 | xlock | 0 | 0 | 160 |

Points of the row's player against the column's, out of 50:

| | BCTS | El-T | LTris | Della | xtbot | Nullpo | sr | t.ai | Custom | KSirtet | xlock |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| BCTS | | 21 | 35 | 33 | 46 | 45 | 49 | 50 | 50 | 50 | 50 |
| El-Tetris | 29 | | 27 | 30 | 41 | 43 | 49 | 50 | 50 | 50 | 50 |
| LTris | 15 | 23 | | 30 | 41 | 41 | 46 | 49 | 44 | 50 | 50 |
| Dellacherie | 17 | 20 | 20 | | 39 | 40 | 45 | 47 | 47 | 50 | 50 |
| xtbot | 4 | 9 | 9 | 11 | | 34 | 43 | 46 | 47 | 50 | 50 |
| NullpoMino | 5 | 7 | 9 | 10 | 16 | | 26 | 25 | 35 | 43 | 50 |
| sr | 1 | 1 | 4 | 5 | 7 | 24 | | 27 | 29 | 41 | 50 |
| tetrisai | 0 | 0 | 1 | 3 | 4 | 25 | 23 | | 30 | 46 | 50 |
| Custom Tetris | 0 | 0 | 6 | 3 | 3 | 15 | 21 | 20 | | 46 | 50 |
| KSirtet | 0 | 0 | 0 | 0 | 0 | 7 | 9 | 4 | 4 | | 50 |
| xlock | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | |

### Duels on 10 rows, and alone

| Player | Duels on 10 rows: points of 500 | Alone: lines, mean | Alone: lines, median | Alone: games lost of 50 |
|---|---:|---:|---:|---:|
| BCTS | 394.5 | 811 | 554 | 40 |
| El-Tetris | 382 | 930 | 759 | 40 |
| Dellacherie | 359.5 | 783 | 612 | 43 |
| xtbot | 352 | 502 | 320 | 49 |
| LTris | 349.5 | 73 | 56 | 50 |
| tetrisai | 237 | 78 | 55 | 50 |
| Custom Tetris | 231 | 39 | 29 | 50 |
| NullpoMino | 166.5 | 12 | 8 | 50 |
| sr | 147 | 25 | 15 | 50 |
| KSirtet | 131 | 13 | 12 | 50 |
| xlock | 0 | 0 | 0 | 50 |

### Alone on 20 rows

| Player | Games lost of 50 | Lines, mean | Lines, median | Pieces, median |
|---|---:|---:|---:|---:|
| Dellacherie | 0 | 1,998 | 1,998 | 5,000 |
| El-Tetris | 0 | 1,998 | 1,998 | 5,000 |
| BCTS | 1 | 1,984 | 1,998 | 5,000 |
| xtbot | 1 | 1,974 | 1,998 | 5,000 |
| LTris | 10 | 1,766 | 1,996 | 5,000 |
| tetrisai | 47 | 584 | 367 | 954 |
| Custom Tetris | 50 | 250 | 186 | 505 |
| sr | 50 | 246 | 194 | 520 |
| NullpoMino | 50 | 121 | 94 | 273 |
| KSirtet | 50 | 38 | 33 | 123 |
| xlock | 50 | 0 | 0 | 13 |

A game that reaches 5,000 pieces stops there, at about 2,000 rows, so the first
five can only be told apart by the games they lose.

### What it says

- **BCTS and El-Tetris are the best two**, and it cannot say which is better:
  BCTS has a few more points, El-Tetris wins their own duels (29 of 50 on 20
  rows, 26 on 10) and lasts longer alone. A score between 18 and 32 of 50 can
  easily be chance.
- **Lasting alone does not say who wins duels**, on the same board and pieces.
  LTris loses 10 games of 50 alone and xtbot 1, yet LTris takes 41 points of 50
  from xtbot, and it is third in the duels. NullpoMino lasts less than tetrisai,
  Custom Tetris and `sr` alone, and finishes above all three.
- LTris and NullpoMino both send about 16 rows of junk for every 10 they take,
  against 10 to 12 for the best two.
- The 10-row figures overstate LTris's weakness alone (73 rows): it avoids
  clearing a single row while the pile is 12 rows high or less, limits written for
  20 rows, so on 10 rows it always does (reasoning on the code, not measured).
- **sr**, Netris's own robot, is in the lower half, above KSirtet and `xlock` on
  20 rows.
- Duels on 10 rows are short (a few dozen pieces), so luck weighs more there.
- A place says how a player does in this game, with these rules and without a
  next piece, not how good the program it comes from was at home. Dellacherie is
  reported to have averaged about 280 rows alone on a board of 10: the 783 here,
  under other game-over and tie rules, is not a reproduction of that, and the
  reason for the gap has not been established.


## Verdict

GO, as additions: every player is selectable, each was checked as the table at
the top says, the game accepts every move of those that rate moves, and nothing
else in the game changed for a person playing, except that the pieces can now
be changed. `xlock` is there as a curiosity: it does not play.

Open: the two 2009 papers have not been read, Dellacherie's own tie rule is
missing, and BCTS and El-Tetris are not separated. Nothing is published until the
maintainer says so.
