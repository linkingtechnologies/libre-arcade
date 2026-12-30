# Third-party material

| Material | Where | Author | Terms |
|---|---|---|---|
| xblackjack 2.2: rules, strategy, hint tables, window arrangement | `public/src/game.js`, `strategy.js`, `cards.js` (translations), `public/index.html` | © 1992 Kirk Erickson and Silicon Graphics Inc. | the notice in `public/CREDITS.md`; translation GPL-3.0-or-later |
| The simple strategy in the help | `public/index.html` | Kirk Erickson | the same notice; reworded in English and Italian from the original help text |
| Card drawing | `public/src/draw.js` (translation) | © Erickson and SGI (1992), Rose and Sun (1990), Lemke and NCD (1990), Woods and Sun (1989) | the same grant; translation GPL-3.0-or-later |
| Card bitmaps, from the Solitaire "Spider" | `public/src/bitmaps.js`, `screenshots/`, covers | © Erickson and SGI (1992), Woods and Sun (1989), Lemke and NCD (1990) | the notice at the top of `bitmaps.js` |
| Original sources, 18 of the archive's 21 files | `reference/` | as above | as above |
| The strategy's index numbers | in `strategy.js` | Edward O. Thorp, *Beat the Dealer* (1966), as entered by Erickson | facts of play; no text of the book is included |

## Left out

- `Table.c`, `Table.h`, `TableP.h`: a widget by David Harrison (UC Berkeley, 1989) with no licence.
- The original's "rules" help text and its insurance help quote a casino's gaming guide (Harrah's), which is not the author's to
  license. The page has its own rules text instead. The quotation remains inside the unchanged `XBlackjack.MOTIF` and
  `XBlackjack.OLIT` files of `reference/`, which are not part of the game.

`public/src/rand.js` is our own implementation of the random number generator of the GNU C library. ESLint is a development
dependency only. The names of Kirk Erickson and Silicon Graphics appear here to credit them, not to endorse or advertise this
version.
