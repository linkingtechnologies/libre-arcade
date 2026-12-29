# The computer opponent

Date: 2026-12-29. Source: `src/comp/` of 2.2.5 (identical in 2.2.1).

## Structure

| File | Role |
|---|---|
| `comp.c` | move choice, dispatch by level, second opening move |
| `eval.h` | evaluation of a single point, included several times with different macros |
| `eval.c` | table of capture values, two evaluation passes |
| `lmove.c` | low levels: reply, counter-reply, capture checks |
| `move.c` | one more ply on top of `lmove` |
| `deeptree.c` | selective search beyond 4 plies |
| `spawn.c` | the computer runs in a child process, over a pipe |

## Evaluation

What is evaluated is **a move**, not the whole position: for the candidate point
the program looks in the 4 directions, counting adjacent stones and beyond one
gap.

- `WINVAL = 0x20000000`; a win is `V_WIN = 1.5 × WINVAL`.
- Double threat of four `WINVAL/4` (`/8` in degraded form); double threat of
  three `WINVAL/32` (`/64`).
- A single threat `V_FORCE = WINVAL/32768`.
- Captures: a value that grows with those already made (`comp_capval[0..3]`,
  about 3, 4, 5 and 6 threats); the fifth is worth a win.
- An exposed pair of one's own costs `-2 × V_FORCE`.
- The least significant bit of the score is used as a marker: odd scores are
  discarded.

## Search

- **Candidates:** only empty points next to a stone, plus the points three steps
  away in line from two adjacent stones of the same colour (capture points).
- **Level 1:** the evaluation alone. **2:** the opponent's best reply.
  **3:** reply and check. **4:** one further ply.
- **Levels 5 and above:** after the 4 plies only about `level` best moves are
  searched deeper, with a minimum share of quiet moves (`level - level/3`). It is
  not a standard alpha-beta.
- No transposition table (the interface only has the label).
- Ties are broken at random with the program's own additive generator (`rnd.c`).
- **Openings:** first stone in the centre; the first player's second stone drawn
  from the 24 points on the edge of a 7×7 square.

In the help text the author writes that he wanted to replace the pruning with a
normal alpha-beta, and that an earlier version used a pattern recogniser trained
with simulated annealing, later abandoned (not included).

## Levels

| Level | Name in the GUI | Text | Curses |
|---|---|---|---|
| 1-6 | Simple, Easy, Med, Hard, Expert, Master | yes | yes |
| 7-9 | absent | yes | no |

## Measured strength

A test program linked to the original object files, unmodified. 20 seeds, colours
swapped (40 games per pair), this PC's CPU, `gcc -O2`.

| Match | Result | Average moves (plies) | ms per move, average | maximum |
|---|---|---|---|---|
| L2 - L1 | 32-8 | 24 | 0.1 / 0.0 | 2 / 0 |
| L3 - L2 | 31-9 | 34 | 0.2 / 0.1 | 2 / 2 |
| L4 - L3 | 26-14 | 34 | 2.9 / 0.2 | 25 / 1 |
| L5 - L4 | 27-13 | 35 | 15 / 3 | 125 / 44 |
| L6 - L5 | 26-14 | 36 | 113 / 20 | 1154 / 265 |
| L6 - L6 (20 games) | 10-10 | 46 | 275 | 3074 |
| L7 - L6 (6 games) | 4-2 | 40 | 1267 / 181 | 8877 / 1418 |

Every level beats the one before it: the difficulty scale works. The sample is
small and says nothing about strength against a human player.

## Quality

Strengths: compact, very fast up to level 5, captures well integrated, a real
step between levels. Limits: no full search, short horizon, no memory of
positions.

Anomalies found by reading the code:

1. `eval.h`, backward direction with two stones:
   `BD_EMPTYP(BOARD->grid[ev_fbloc] == BD_OPP(PLAYER))`. The parenthesis is in
   the wrong place and the condition is always true (the forward direction is
   written correctly). It affects the opponent's score used in `lmove.c`.
2. At the end of `eval.h` the opponent's double threat of three uses `V_D4FORCE`
   instead of `V_D3FORCE`.
3. `pente -perf` expects a 34-move game and gets **30**, even with `-O0`; UBSan
   (signed overflow and bounds) reports nothing. **Cause not determined.**
4. From reading only, not reproduced: with a full board or only losing moves, the
   loop in `comp_selectmove` might never end.

A faithful port must reproduce 1 and 2 and document them.

## Other AIs for a BriscoLab-style laboratory

First survey. The review of code and licences is in `lab-ai-audit.md`, which
corrects this table.

| Project | Language | Declared technique | Declared licence | Last activity | Note |
|---|---|---|---|---|---|
| Shubert Pente 2.2.5 | C | selective search and heuristics | GPL-2.0+ | 2001 | examined here |
| [Mono-Pente](https://sourceforge.net/p/mono-pente/) | C++ | not checked | GPL-2.0 (project page) | not checked (born 2007) | to be examined |
| [dweebo/pentedb](https://github.com/dweebo/pentedb) | Java (AI also C++) | database and AI | GPL-3.0 | 2020 | to be examined |
| [rrutt/PerceptronPente](https://github.com/rrutt/PerceptronPente) | Pascal | mutating pattern weights | MIT | 2026 | alive |
| [LIL-HARRIS/Pente-AI](https://github.com/LIL-HARRIS/Pente-AI) | Python | alpha-beta minimax | MIT | 2026 | recent |
| [rainwolf/pente.org](https://github.com/rainwolf/pente.org) | Java | not checked | AGPL-3.0 | 2026 | live server; AGPL |
| [noahred16/AlphaPente](https://github.com/noahred16/AlphaPente) | C++ | AlphaZero | none | 2026 | unusable without a licence |

A laboratory needs a common interface (position in, move out) and identical
rules: the opening and capture variants differ.
