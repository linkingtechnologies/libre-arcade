# XPat2 in the browser

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/xpat2/public/index.html)**

XPat2 is a collection of 16 solitaire games for Unix and X11 by Heiko Eißfeldt
and Michael Bischoff (1993-2000). This folder ports its engine to JavaScript and
gives it a new interface, in English and Italian, for desktop and phone.

Spider, Gypsy, Klondike, Seahaven Towers, Free Cell, Idiot's Delight, Monte
Carlo, Midnight Oil, Calculation, modified Canfield, Michael's Fantasy,
Canfield, Royal Cotillion, Baker's Dozen, Oonsoo, Blue Moon.

![Spider](screenshots/01-in-play.png)

## How to play

Tap a card, then where to put it; or drag it. Tap the selected card again (or
right click) and the game chooses. Unlimited undo and redo, hints, numbered
deals, a bookmark, adjustable rules. Games are saved in the browser.

## What is here

- `public/src/ui/`: the interface; `public/assets/decks/`: two CC0 card decks.
- `public/src/engine/`: the 16 rule sets, the original deal numbers, hints,
  undo/redo, restart, bookmark, save and load, and the adjustable rules.
- `tools/`: the original C engine built as an oracle, and the comparison with
  the port.
- `test/`: unit tests and a recorded oracle trace.
- `docs/`: the M0 audit (history, licences, variants, algorithms).
- `specs/port-map.md`: which original function became which.
- `reference/`: the upstream source, without the material of unclear rights.

```js
import { Partita } from './public/src/engine/partita.js';

const game = new Partita('Free Cell', { seed: 1 });
const [hint] = game.suggerimenti();
if (hint) game.muovi(hint.src, hint.dst);
game.annulla();
```

Identifiers and comments in the code are in Italian.

## Fidelity

The port plays the same moves as the original C engine, compared step by step:
660 games and 198,660 actions over the 16 games and 17 adjusted rule sets, with
no difference. The level of evidence and its limits are in
[specs/port-map.md](specs/port-map.md).

Two defects of the original are fixed in the port:

- undo and redo now restore the reshuffle count in Midnight Oil and Blue Moon
  (so undoing a reshuffle gives it back);
- a full foundation in Calculation no longer accepts a fourteenth card.

## Commands

```sh
npm test       # node --test
npm run lint   # eslint .
npm run check  # both
```

`npm run dev` serves `public/` on port 8102; `npm run build` copies it to
`game/`.

Checked in Chromium only; not yet on real phones, Firefox or Safari.

## Licence

GPL-3.0-or-later for the port and the tools; XPat2 itself is GPL-2.0-or-later.
See [PROVENANCE.md](PROVENANCE.md) and
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
