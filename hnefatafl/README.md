# Hnefatafl

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/hnefatafl/public/index.html)**

The Norse board game, as written in C by Alexander Söderlund with Alexander Dolgunin and Damian Walker (2013-2014), and
last touched in 2014. Ported to JavaScript and checked against the original program.

- All 18 rule files of the original, from 7×7 to 19×19: Brandub, Ard ri, Tablut, Tawlbwrdd, Hnefatafl, Alea Evangelii,
  Damian Walker's reconstructions, and the capture games Petteia and Ludus Latrunculorum.
- The computer of the original, which plays the same moves; you, the computer or both can play either side.
- The original pictures of the pieces and squares. The port draws the board as the original's X window does: see
  [`specs/port-map.md`](specs/port-map.md).
- Added: menus in place of the console, Italian, keys, touch, a layout for phones and help.
- Left out: saving and loading games, the text interface, Swedish.
- Touch was tried in emulated phone sizes, not on a real phone. Neither the original nor the port has sound, apart from
  the original's beep on a wrong click.

## Playing

Click or tap one of your pieces, then the square it should go to. Right button, or press and hold, marks where a piece can
go. With the keys: arrows, Enter, M to mark the moves, U to undo, N for a new game. The line above the board says what
changes in the chosen game; the page's help says the rest.

On the 19×19 boards level 3 takes many seconds a move, so those start at level 2.

## Commands

`npm run dev`, `npm run build`, `npm start`, `npm test`, `npm run lint`, `npm run check`. If port 8080 is taken:
`node scripts/serve.mjs public 8097`.

`npm run compare` compares moves, endings and the computer with the original (`npm run compare quick` for a shorter
run, `npm run compare rules` for random games only); `npm run compare-pictures` compares the drawing. Both need a Unix shell (WSL on Windows) with `gcc`; the second also needs the X11 and Xpm headers, Xvfb, xdotool,
xwd and xwininfo. `tools/pictures.py` (Python with Pillow) makes the PNG pictures from the original XPM ones.

## Licence

The original is under the ISC licence, kept in [`public/LICENSE-ISC.txt`](public/LICENSE-ISC.txt) together with what comes
from it; the new code is GPL-3.0-or-later.

See [`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md), [`PROVENANCE.md`](PROVENANCE.md),
[`specs/port-map.md`](specs/port-map.md) and [`docs/m0-report.md`](docs/m0-report.md).
