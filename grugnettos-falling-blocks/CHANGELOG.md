# Changelog

## 2.0.0 — 2027-01-01

- The game is called Grugnetto's Falling Blocks. Netris stays as the name of the
  original, in the credits.
- You can play against the computer, with the rules and the screen of the
  original's game for two: the same pieces, junk rows, shared pause, `s` to stop
  watching. Five levels of opponent and, apart from them, five settings for its
  reflexes, at the pace of xtbot.
- Eleven computer players, any of which can also play for you: the original's
  sample robot `sr`, xtbot, xlockmore's tetris mode, KSirtet, LTris,
  Dellacherie, BCTS, El-Tetris, NullpoMino, Custom Tetris and tetrisai. The
  menus name LTris, El-Tetris, tetrisai and Custom Tetris by their authors.
- On your own, difficult pieces can be chosen: Bastet deals them.
- A new start page, laid out like the one of Grugnetto's Briscola, "Help &
  credits" and an English/Italian switch.
- The boards are drawn as on the original's 80x24 terminal. The line counter,
  which the original did not have, is gone. The page fits the window.
- The keys and the timing are now the original's: space drops, `m` moves one row
  down, `p` pauses and `f` makes the fall faster.
- Fixed: pressing hard drop again and again kept the piece from locking.
- Fixed: after a restart during a game, the old game came back and drew over
  the new one.
- Tests on screens saved from the original, a computer tournament and a
  benchmark in `scripts/`, and notes on how old programs paced their computer
  player in `specs/pacing.md`.

## 1.0.0 — 2026-09-07

- Ported the single-player core of Netris 0.52 (1994–1999, Mark H. Weaver,
  GPL-2.0-or-later) to JavaScript: board, the seven standard pieces (kept
  as the original's own turtle-graphics representation), falling, locking,
  line clearing, and the exact random-number generator. See
  `SOFTWARE_ARCHAEOLOGY.md` and `PROVENANCE.md`.
- Added a dependency-free canvas UI and dev tooling
  (`npm run dev`/`build`/`start`/`test`/`lint`/`check`), servable by any
  static web server with no framework or hosting platform required.
- Documented, not ported: the original's network two-player mode
  (`inet.c`), its external-robot pipe protocol (`robot.c`), and the sample
  Tetris-playing heuristic written to demonstrate that protocol (`sr.c`).
