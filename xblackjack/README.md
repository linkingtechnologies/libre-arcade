# xblackjack

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/xblackjack/public/index.html)**

The blackjack Kirk Erickson wrote for X11 and Motif, version 2.2 of 1993, ported from C to JavaScript and checked against the
original program. It was made "to get you ready for the casino": it counts the cards with you and shows why it would hit or
stand. No real money is involved.

- The rules, the shuffle, the strategy and the four hint tables are translated function by function;
  [`specs/port-map.md`](specs/port-map.md) lists every difference.
- The same moves on the original C code and on the port give the same state, over 324,000 moves. With the same seed the cards
  are the same.
- The 52 cards and the back, as the original draws them, are identical pixel by pixel.
- Five bugs of the original are fixed, among them a hint that printed a random number.
- The page adds English and Italian, touch and keyboard controls, a layout for phones, help and scaling to the window.
- Touch controls were tried in emulated phone sizes, not on a real phone.

## Playing

Place a bet with the slider or the button under it, then split, double down, hit or stand. The white frame marks what the
program would do. Press the message bar for a clue: the high-low index and the strategy table behind the advice. The autoplay
slider lets the program play by itself.

One deck, the dealer hits a soft 17, blackjack pays 3 to 2, double down on 10 or 11 only. You start with $200.

The original's options are URL parameters: `?bankroll=500&decks=6&betUnit=5&adjustBetUnit=true`; `?seed=188` fixes the shuffle.

## Commands

`npm run dev`, `npm run build`, `npm start`, `npm test`, `npm run lint`, `npm run check`. If port 8080 is taken:
`node scripts/serve.mjs public 8097`.

`npm run compare` and `npm run frames` run the comparisons with the original C code; see `specs/port-map.md` for what they need.
`npm run bitmaps` regenerates the card bitmap module.

## Licence

The original is © 1992 Kirk Erickson and Silicon Graphics Inc., with card pictures from the Solitaire "Spider", under
permissive notices reproduced in [`public/CREDITS.md`](public/CREDITS.md). The new code of the port is GPL-3.0-or-later.

See [`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md), [`PROVENANCE.md`](PROVENANCE.md),
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) and [`docs/m0-report.md`](docs/m0-report.md).
