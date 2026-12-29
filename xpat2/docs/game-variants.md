# The 16 variants of XPat2 1.07

Read from `r_*.c` and confirmed by dealing each game in the compiled engine
(`rulepool` in `moves.c` lists 16). "Build" is what may be placed on a column.

Foundations are built up from the ace in suit unless stated. "Group" says which
runs move together.

| # | Game (option name) | Decks | Deal | Build; group | Empty column | Stock | Win |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Spider | 2 | 10 columns, 54 cards (4 down + 1 up, four columns one more); 50 in stock | down, any suit; same-suit run | any | 10 at a time, only with no empty column | all 8 suits complete, on foundations or left whole in columns |
| 2 | Gypsy | 2 | 8 columns, 2 down + 1 up; 80 in stock | down, alternate colour; same | any | 8 at a time | all on foundations (cards may come back) |
| 3 | Klondike | 1 | 7 columns of 1–7, last one up; 24 in stock | down, alternate colour; same | kings | 1 card, 3 redeals | all on foundations |
| 4 | Seahaven Towers | 1 | 10 columns of 5, 2 cards in 4 cells | down, same suit; as many as free cells + 1 | kings | none | all on foundations |
| 5 | Free Cell | 1 | 8 columns of 7 and 6; 4 cells empty | down, alternate colour; (cells+1)·2^empty columns | any | none | all on foundations |
| 6 | Idiot's Delight | 1 | 4 columns of 1; 48 in stock | none; single card to an empty column | any | 4 at a time | stock empty and only 4 cards left (aces rank high) |
| 7 | Monte Carlo | 1 | 5×5 grid | pair equal ranks that touch, also diagonally | — | grid compacted and refilled | all cards removed |
| 8 | Midnight Oil | 1 | 17 fans of 3 and one of 1 | down, same suit; single card | never filled | 2 reshuffles; 1 rotation within a pile | all on foundations |
| 9 | Calculation | 1 | 4 foundations seeded A, 2, 3, 4; 4 waste piles; 48 in stock | foundations rise by 1, 2, 3, 4 (modulo 13), suit ignored | — | one card at a time to a waste pile or foundation | all on foundations |
| 10 | modified Canfield | 1 | 1 base card; 4 columns of 1; 3 open; rest in stock, top visible | down, alternate colour; whole column only | filled from stock, then waste | 3 at a time, 999 redeals | foundations built round the corner from the base rank |
| 11 | Michael's Fantasy | 1 | 6 columns, 3 down + 5 up (four get one more); 4 cells | down, alternate colour; same | any | none; 5 rotations | all on foundations |
| 12 | Canfield | 1 | 13 reserve, 1 base card, 4 columns of 1, 3 open | down, alternate colour, king on ace; whole column only | from reserve, then waste | 3 at a time, 999 redeals | as 10 |
| 13 | Royal Cotillion | 2 | 8 foundations; 3 columns of 3; 12 single cells; rest in stock | no building | never filled; cells refill from waste or stock | 1 card, no redeal | foundations (four from A, four from 2) step by 2 |
| 14 | Baker's Dozen | 1 | 13 columns of 4, kings moved to the bottom | down, any suit; single card | never filled | none | all on foundations |
| 15 | Oonsoo | 48 cards, no kings | 12 columns, 1 down + 1 up; 24 in stock | same rank, suit order | suit of clubs only | 12 at a time | each column holds four of a rank in order |
| 16 | Blue Moon | 1 | 4 rows of 14 places, aces moved to the first place | a hole takes the next card of the same suit as its left neighbour | — | unlimited reshuffles of the unordered cards | 4 rows in order, ace to king |

Suit handling: four French suits everywhere; colour matters only where
"alternate colour" is shown. Oonsoo orders suits clubs < spades < hearts <
diamonds. It was adapted from a hanafuda game.

Scores exist for Spider, Gypsy, both Canfields and Blue Moon.

## Configurable rules

Command line: number of decks, columns, cells, face-up and face-down cards,
jokers, and parameters `-p0`…`-p3`, each only where the rule set allows it.

| Game | Parameter |
| --- | --- |
| Spider | p0: when the stock may be dealt (0 standard, 1 or 2 relaxed) |
| Klondike | p0: take back from foundations; p1: redeals (3); p2: cards per deal (1) |
| Seahaven, Free Cell | p0: ignore the group-move limit |
| Midnight Oil | p1: reshuffles (2); p3: rotations (1) |
| Michael's Fantasy | p3: rotations (5); columns, face-up, face-down |
| Calculation | face-up seed cards |
| Baker's Dozen | columns (2–13) |
| Royal Cotillion | columns, cells, face-up, face-down |

Klondike's default is draw one, with three redeals. `rules.template` allows a
new rule set in C; there is no rule file read at run time.

## Hints per game

The generic hint code is described in [algorithms.md](algorithms.md).

| Own ranking | Games |
| --- | --- |
| `std_good_hint` | Spider, Gypsy, Klondike, Seahaven, Free Cell, Michael's Fantasy, Baker's Dozen |
| own function | Blue Moon, Calculation (foundation moves only) |
| none (all moves equal) | the rest; Monte Carlo lists each pair once |

## Difficulty, as measured

1,000 deals per game (seeds 1–1000), two naive players: one follows the game's
own hints and deals when they lead nowhere new, one tries every legal move in a
fixed order, foundations first. Neither searches or backtracks.

These numbers describe **those two players**, not how hard a game is, and not
how many deals can be solved.

| Game | Hint follower wins | Fixed-order player wins |
| --- | --- | --- |
| Spider | 0 | 0 |
| Gypsy | 0 | 1 |
| Klondike | 263 | 83 |
| Seahaven | 2 | 0 |
| Free Cell | 0 | 0 |
| Idiot's Delight | 0 | 7 |
| Monte Carlo | 307 | 307 |
| Midnight Oil | 18 | 20 |
| Calculation | 0 | 0 |
| modified Canfield | 460 | 662 |
| Michael's Fantasy | 0 | 0 |
| Canfield | 0 | 33 |
| Royal Cotillion | 5 | 5 |
| Baker's Dozen | 1 | 1 |
| Oonsoo | 0 | 4 |
| Blue Moon | 1000 | 1000 |

Blue Moon is won every time because reshuffles are unlimited. Free Cell, known
to be almost always solvable, shows how far one-move heuristics are from a
solver.
