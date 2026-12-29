# KWappen

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/kwappen/public/index.html)**

The puzzle Jens Schulz wrote for KDE: four columns of heraldic stones, a computer that keeps adding one more, and a clock. This
is version 1.1.5 (2004), ported from C++ to JavaScript and checked against the original code.

- The logic is translated function by function; [`specs/port-map.md`](specs/port-map.md) lists every difference and quirk.
- The same clicks, keys and timer ticks on the original code and on the port give the same state and the same `rand()` draws,
  over 50,000 generated games.
- The original pictures are not here. The 16 coats of arms and the two backgrounds are new, and no arms belong to a real place.
- Italian and English, mouse, touch and keyboard. Touch was tried in emulated phone sizes, not on a real phone.

## Playing

Make every column hold at most one stone, as fast as you can.

Each turn, move any stone on top of a column (its own counts, so this can be a pass), or reverse a column with its `⇅` button.
Then the computer puts its stone on the column under the arrow. You may swap the computer's stone once a turn.

Two or more equal stones upon each other disappear, and so do rows of four stones of one suit (♣ ♦ ♥ ♠), in chains too. A green
`3` marks a row with three of one suit. A column of 10 or more stones after that loses the game.

Keys: arrows and Enter to pick and move, Esc to take back, 1-4 reverse, Space swaps, N new game, H highscore, F1 and F2
backgrounds. Changing the background also takes the turn back, as it did in the original.

## Commands

`npm run dev`, `npm run build`, `npm start`, `npm test`, `npm run lint`, `npm run check`. If port 8080 is taken:
`node scripts/serve.mjs public 8141`.

`npm run compare` runs the comparison with the original C++ code; it needs g++ and glibc (on Windows, WSL). `npm run page` plays
the page in headless Chrome and writes `screenshots/`.

## Licence

The original is © 2001-2004 Jens Schulz, GPL-2.0-or-later. So are the files that translate it (`public/src/engine.js`,
`highscore.js`, `seed.js`). The rest of the port, the new pictures included, is GPL-3.0-or-later.

See [`PROVENANCE.md`](PROVENANCE.md), [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) and
[`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md).
