# Architecture of the original

Inform 6, Z-machine version 6, without the standard library. `scopa.inf` has 1859
lines; `milcards.h` contains the Milanese cards.

## Data

| Structure | Meaning |
|---|---|
| card | integer 1–40: suit = (c−1)/10 (0 coppe, 1 denari, 2 spade, 3 bastoni, as in the drawings of every deck; the `pcard` debug abbreviations swap the last two), value = (c−1)%10+1; 0 = empty; settebello = 17 |
| pile | byte 0 = number of cards, then the cards |
| `deck[41]`, `table[13]` | deck and table |
| `player0[50]`, `player1[50]` | captures (0–40), hand (41–44), scope (45), denari (46), settebello (47), primiera (48), total (49); 0 = human |
| `moves` (256 × 16) | stack of moves: card, number of captures, captured cards |
| `dis_hand0/1`, `dis_table` | screen positions, stable when a card leaves |

## Flow

`Main` → `menu` → `Game` → `Hand` (shuffle, 4 cards to the table, 6 deals of 3+3)
→ `play` → `computermove` or human choice → `makemove` → `result`.

## Rules as implemented

| Rule | Detail |
|---|---|
| Shuffle (105–118) | Fisher–Yates with the Z-machine's `random`; **reshuffles if there are 3 or 4 kings among the 4 table cards** (not in the README) |
| Who starts | the human in the first hand, then alternating |
| Capture | a single card is compulsory over combinations; the combination is the player's choice |
| Scopa | table emptied, never with the last card of the hand; the card stays face up under the pile |
| End of hand | what is left on the table goes to whoever captured last |
| Points | scope, cards (>20), denari (>5), settebello, primiera; primiera 0 if a suit is missing; a tie gives no point |
| End of game | at least 11: whoever is ahead wins and the game returns to the menu; on a tie it asks "Do you wish to go on? (ESC = no)" (the README says play goes on) |

`lasttocap` (who captured last) is not reset between hands: it would matter only
in a hand with no captures, practically impossible.

## Interface

V6 windows, `@draw_picture` from Blorb, Milanese deck drawn with rectangles
(`HardPic`), mouse through `@read_mouse`, 640×480. A click on the same card steps
through the combinations; OK confirms and accepts the computer's move. ESC twice
or "abort" restart. Hidden key (code 134): skips the confirmations.

## Algorithmic or platform

| To be ported faithfully | To be replaced |
|---|---|
| encoding and order of the piles, `generate_moves`, `makemove`/`unmakemove`, `evaluate`, `evaltree`, `primescore`, `result`, shuffle with the kings rule | windows, colours, buttons, mouse, Blorb, `HardPic`, `memmove`, text output in the hidden window |

## Platform dependencies

- Compiler: Inform 6 (originally 6.31).
- Interpreter: V6 with graphics; for colours it uses `EXT:13` and `EXT:29`
  (Standard 1.1). Frotz SDL 2.54 stops on the latter.
- Signed 16-bit arithmetic (it matters for the AI's probability).
- The interpreter's random generator: the original sequences cannot be reproduced
  in the browser; for tests the deck is injected.
- State to save: deck, table, two players, `ply`, `lasttocap`. The game has no
  save.
