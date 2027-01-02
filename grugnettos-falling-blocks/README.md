# Grugnetto's Falling Blocks

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/grugnettos-falling-blocks/public/index.html)**

The name in this collection of a faithful port of [Netris](https://web.archive.org/web/20110831162119/http://netris.org/)
0.52 (1994–1999) by Mark H. Weaver — a compact, GPL-2.0-or-later Tetris
clone whose upstream site has been dead since at least 2011 and whose last
real code change dates to 1999. The game for one is the original's; its game for
two is played against a computer player instead of a person on the network. See [`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md)
for the recovery story and [`PROVENANCE.md`](PROVENANCE.md) for exactly
what was and wasn't ported.

Board size, piece shapes (represented the original's own way, as short
turtle-graphics programs rather than coordinate grids), falling/locking,
line clearing, and even the exact random-number generator are preserved. So
is the original's own decision to ship single-player with no score and no
automatic speed-up — its own README calls that mode "very boring" and says
why.

## Running it

```bash
npm run dev
```

Then open `http://localhost:8080/`. `npm run build` packages `public/` into
`game/` for deployment to any static web server; `npm start` builds and
serves that packaged output.

## Controls

The keys are the original's (`netris.h`, `"jkl mspf^l"`): `j` `l` move · `k`
rotate · `space` drop · `m` one row down · `p` pause · `f` faster (one-way).
Added by this port: the arrow keys (`←` `→` move, `↑` rotate, `↓` one row
down) and `r` restart. Under the boards a button does what `f` does (on your own)
or what `s` does (against the computer).

## The page

The game opens on the choice of what to play: against the computer or on your
own. The header has the link to the arcade, "New game" (back to that choice), the
English and Italian switch and "Help & credits". The game pauses while the choice
or the help is on screen.

## The screen

The boards are drawn as the original drew them on its 80x24 terminal: `[]`
blocks, the frame, and `==` marks under the columns of the falling piece. The
rest of that screen (the title line, the opponent's address, the seed, the speed
in milliseconds, the robot's messages and the clock) is not shown; the page says
what a player needs under the boards, in English or Italian. The whole screen is
still composed and compared with the original's (`composeScreen` in
`public/src/screen.js`). The colours and the font are the port's choice.

The game itself is played with the keyboard: there are no touch controls, and the
mouse only works the menus.

## Playing against the computer

Choose the opponent's skill and, apart from it, the opponent's reflexes; a
particular opponent can be picked under "Advanced options". The two boards stand
side by side, as in the original's game for two, and its rules apply:

- both are dealt the same pieces (junk rows change what comes next for the one
  who receives them);
- clearing 2, 3 or 4 rows at once sends 1, 2 or 4 rows of junk;
- `p` pauses both, `s` stops and resumes watching the other board, `f` does
  nothing;
- the one who can still place a piece when the other cannot has won.

The level sets who plays:

| Level | Opponent, drawn at random |
|---|---|
| ★☆☆☆☆ Training | KSirtet |
| ★★☆☆☆ Beginner | Custom Tetris, tetrisai, sr |
| ★★★☆☆ Intermediate | NullpoMino, xtbot |
| ★★★★☆ Expert | Dellacherie, LTris |
| ★★★★★ Master | El-Tetris, BCTS |

In the game's menus the four programs with "tris" in their names go by their
authors: Speck (LTris), El-Ashi (El-Tetris), Lee (tetrisai) and Žára (Custom
Tetris).

The reflexes set how fast the opponent types: it sends one key after another and
waits before it drops, the way xtbot does. One wait lasts 0.7, 0.5, 0.35, 0.2
or 0.12 s, from "Very slow" to "Lightning"; "Medium" is chosen at the start. The
higher the pile, the fewer the waits between its keys.

xlockmore's player can be chosen too, outside the levels; it has no reflexes to
choose. The levels order the players by how they did against each other; they
have **not** been measured against people. There is no network play.

## Autopilot players

Under "Advanced options" you can let a player play for you and choose which.
There are eleven, most of them ports of the computer players of other games, checked
against their own code.

- **sr** (1994–1996), the default: the heuristic Mark Weaver wrote to
  demonstrate Netris's external-robot protocol, ported to play directly against
  the engine instead. See [`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md).
- **xtbot** (1996): the automatic player of xtris, by Roger Espel Llima, ported
  from its own code and checked against it.
- **Dellacherie** (2003) and **BCTS** (Thiery and Scherrer, 2009): two published
  ways of rating a board. They never played Netris; what connects them to the
  game was written for this port.
- From other games and programs: **xlockmore**'s tetris mode (which moves at
  random), **KSirtet**, **LTris**, **NullpoMino**, **El-Tetris**,
  **tetrisai** and **Custom Tetris**.
- **Bastet** ("Difficult pieces", on your own) does not place pieces: it deals them, choosing the one that
  helps least.

How they were built, how they were checked and how they compare is in
[`specs/players.md`](specs/players.md). `node scripts/tournament.mjs` plays them
against each other on the same pieces. Netris's own random generator repeats
its pieces after 150 at most, as the original does.

## Tests

```bash
npm test
```

The whole screen is compared cell by cell with the one the original draws, for
one player and for two, and the boards on the page are checked against it. `npm test`
uses screens saved from the original; `node tests/oracle/compare.mjs` builds the
original with gcc and compares many games. The engine and the robot also have
unit tests. What is and is not covered is in
[`specs/port-map.md`](specs/port-map.md).

## License

This project's own code is GPL-3.0-or-later, exercising the "or later"
permission of Netris's own GPL-2.0-or-later license — see
[`LICENSE`](LICENSE), [`PROVENANCE.md`](PROVENANCE.md), and
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

## History

See [`CHANGELOG.md`](CHANGELOG.md).
