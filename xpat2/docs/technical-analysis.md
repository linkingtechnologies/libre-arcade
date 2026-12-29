# Architecture

About 17,000 lines of C and C++ in `src/`; about 4,900 form the engine, of which
2,000 are the rule files.

## Layers

| Layer | Files |
| --- | --- |
| Engine | `moves.c`, `rules.c`, `hints.c`, `util.c`, `commands.c`, `loadsave.c`, `messages.c` |
| Rules | `r_*.c` (each also holds its own screen layout) |
| Toolkit-independent layout | `layout.c`, `arrows.c`, `xpatgeo.h` |
| Interfaces | Athena, raw Xlib, XView, Motif (two), Qt |

The README calls Athena the default, but the 1.07 `Xpat.tmpl` as shipped
selects Qt, "not yet finished" by its own comment.

`xpat.h` states the convention: lower-case files are portable C, upper-case ones
belong to an interface. The separation is real: the engine compiled and played
all games with empty stubs for the interface.

It is not clean. Engine functions call drawing functions directly
(`draw_pileupdate`, `show_message`), `xpat.h` mixes widget prototypes with game
ones, and the rule files include geometry.

## Card and state model

- A card is an integer: suit in the low two bits, rank above; 60 and up are jokers.
- One array `cards[504]` holds every card; `ind[pile]` marks where each pile
  starts, so a move is a block rotation. Piles are foundations, columns, cells,
  waste, stock (at most 63).
- `visible[]` marks face-up cards.
- Two globals, `rules` (copy of the chosen table) and `game`: one game per process.

## Rule definition

`struct rules`: counts (decks, columns, cells, face-up, face-down, jokers, four
parameters), flag words (`variant`, `move_bits`) and optional function pointers
(deal, new cards, move validity, sequence, win, hint value, score, layout).
Adding a game means writing C and listing it in `rulepool`.

## Randomness, undo, hints

See [algorithms.md](algorithms.md).

## Personalisation

Button and message texts by language files, key bindings, resource files, card
sets through `-xpmdir`, sounds, a shared log of wins.

## Reuse in Libre Arcade

A port should translate behaviour, not structure: an immutable or
per-instance state instead of two globals, rules without drawing calls, and a
new renderer on CC0 cards. The C engine can serve as an executable oracle: the
same seed gives the same deal, and the move list can be replayed and compared.
That is the strongest verification level in the collection's hierarchy, and it
already works headless.
