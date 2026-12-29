# Port map

Verification levels as in the collection's `AGENTS.md`.

## Pente 2.2.5 → `public/src/shubert/`

| C | JavaScript | Level |
|---|---|---|
| `board.c` | `board.js`: constants, `xyLoc`, `locName` | 1 |
| `play.c` `pl_init`, `pl_movep`, `pl_move`, `pl_undo` | `Game`: `reset`, `isLegal`, `move`, `undo` | 1 (`isLegal`, `undo`: tests) |
| `wmslib/src/wms/rnd.c` `rnd_create`, `rnd_int32` | `createRnd` | 1 |
| `comp/eval.h`, `comp/eval.c` | `eval.js` `evaluate` (macros become flags) | 1 |
| `comp/lmove.c` `comp_lmove`, `comp_end_tiny`, `comp_end_eval` | `search.js` `lmove`, `endTiny`, `endEval` | 1 |
| `comp/move.c` `comp_move` | `move` | 1 |
| `comp/deeptree.c` | `deeptree` | 1 |
| `comp/comp.c` `comp_selectmove`, `turn_2`, `init_comp` | `selectMove`, `markCandidates` | 1 |
| glibc `qsort` | `msort` | 1 |

Differences, all outside what the C program can answer: no legal candidate
returns `null`; the level underflow returns the first candidate
(`lastSearch.originalHangs`). Unused slots of `nlcheck`, uninitialised in C,
are location 0 here.

Not ported: `comp/spawn.c` (a Web Worker does its job), the three interfaces,
network play, saving, undo and redo history.

## Pente-AI → `public/src/penteai/ai.js`

`ai_engine.py`, the rules in `game.py`, `heuristics.py` and
`heuristics_threat.py`. Level 1 at depths 1 and 2, and four positions at depth 3 (the depth the game plays,
the author's default). Kept: a move capturing several pairs counts as one.

## Perceptron Pente → `public/src/perceptron/ai.js`

`MoveForPlayer` and `ComputeMatchScore` of `code.pas`. Level 3: no Pascal
compiler was used, and the random numbers differ. Learning is not ported.

## Adapters (`public/src/engines.js`)

The position is handed over from Shubert's rules. The two newer programs do
not know the opening rule: a forbidden second stone moves to the nearest legal
point.
