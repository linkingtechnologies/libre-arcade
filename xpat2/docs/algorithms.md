# Algorithms in XPat2 1.07

Everything here is implemented in the source. Possible improvements are listed
separately at the end.

## Deal generator

- `util.c`: subtractive lagged generator, 55 words, lag 24, modulus 10⁹,
  165 warm-up draws.
- The seed is the time unless given; it is taken modulo 10⁹, so a deal can be
  replayed by number.
- `shuffle` (`moves.c`) picks the v-th remaining card for each position, which
  is quadratic and uniform up to the generator. `rng = 0` selects the older
  `prand() % n` draw.
- Some games then rearrange: Calculation pulls out the seed cards, Baker's Dozen
  sinks kings, Blue Moon moves aces.
- Deals are not checked for solvability. "Generate solvable starting positions"
  was a to-do in 1.04.
- The numbering is XPat2's own; Free Cell numbers do not match Microsoft's.

## Hints (`hints.c`, `rules.c`)

1. For each pile take the longest movable run (or the selected one).
2. Try it on every column and foundation with `move_valid`.
3. Never suggest a move to a cell. Skip empty columns when any card may go
   there; offer them when only kings or clubs may, or (Blue Moon) always.
4. Score with `good_hint`, or 100. Drop scores below 2 when nothing is selected.
5. Sort by score (`qsort`), at most 256, and cycle through them.

`std_good_hint` starts from 15 (30 to a foundation, 1 from a foundation) and
adjusts: same suit +15, emptying a column +10 or +100, turning a card +10, moves
that change nothing −15. One move ahead, no search.

Left click uses the same list (`generic_automove`) and falls back to an empty
column or cell. `m` applies the best hint repeatedly.

The manual itself says that "no hints" does not mean that there is no move.

**Measured.** On seed 1: Free Cell has 34 legal moves and 2 hints, Seahaven 28
and 4, Michael's Fantasy 25 and 1. In Canfield the hint follower never won in
1,000 deals while the fixed-order player won 33 times, consistent with hints
that never fill an empty column there.

## Undo, redo, replay

- A move is a 32-bit word: the move in the low half, its inverse in the high
  half, with a flag when a card was turned (`etc/MOVES`).
- Special words mark a deal, a shuffle, a rotation, a cheat penalty and the
  begin and end of a compound move.
- The history is a growing array; undo and redo are unlimited.
- Replay restarts the deal and redoes the moves. One bookmark can be set.
- Undoing a move that revealed a card, or a deal, raises a cheat counter.
- A save file holds the rule set, custom parameters, seed, counters and the
  move list; loading deals the seed again and replays to the saved position.

Tested on 20 deals per variant: restart returns to the deal, redo returns to the
end, save and load reproduce the position, except as noted below.

## End of game

`check_win_game` after each move; winning appends a line to a shared log. There
is **no detection of a lost or blocked game** and **no solver**.

## Defects observed

| Defect | Where | Effect | Status |
| --- | --- | --- | --- |
| `save_game` declares 24 arguments and writes 32 | `loadsave.c` (1.04, 1.06, 1.07) | stack overflow on every save; the program as built here segfaults on Save | fixed by Debian `patch-loadsave.diff` |
| reshuffle counter not restored by undo or redo | Midnight Oil, Blue Moon | restart leaves reshuffles spent (cards do come back); loading such a save fails `assert(game.counter[1] == args[13])` | open upstream; fixed in the port |
| bonus tests `rules.variant & ST_MASK` instead of `move_bits` | `std_good_hint` | Spider's 10000 bonus for completing a suit never applies (source reading) | open |
| reads index −1 | `rules.c:330,336`, `hints.c:105` | out-of-bounds read, no visible effect | open |
| a full Calculation foundation accepts a fourteenth card | `r_Calculatio.c` | reads past `order[4][13]` | open upstream; fixed in the port (found while porting) |

The first two were reproduced with the harness and again in the running program. "Open" means that no Debian
patch listed in `debian/patches/series` addresses it by name or content that was
checked.

## Ideas worth taking (not implemented upstream as such)

- One rules table with bit flags for empty columns, building and groups, plus
  optional hooks: a compact way to describe many games.
- The inverse-move encoding: undo, redo, replay and save from one list.
- Hints ranked by a per-game function.

Possible improvements for an original game, none of which XPat2 has: a solver
with certified deals (Grugnetto's Klondike already does this with a bounded
worker and an "unknown" answer), dead-position warnings, hints that cover every
legal move, look-ahead. BriscolaLab's approach of comparing strategies in an
arena suits the tuning of hint functions.
