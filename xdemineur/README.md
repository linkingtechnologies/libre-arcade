# XDémineur

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/xdemineur/public/index.html)**

The minesweeper Marc Baudoin wrote for Unix and X11 to learn Xlib (1993), in its last version, 2.1.1 (1999), ported from C to
JavaScript and checked against the original program.

- The rules and the window are translated function by function; [`specs/port-map.md`](specs/port-map.md) lists every
  difference.
- The same moves on the original C code and on the port give the same state, over 1,200 random games. With the same seed the
  mines are in the same places.
- 41 pictures of the original, taken on a virtual X server, and of the port are identical pixel by pixel. The pixmaps are
  Baudoin's.
- Two fixes from Debian are applied: a lost game is never counted as won, and a new game keeps the chosen number of mines.
- The page adds Italian and English, touch and keyboard controls, help and scaling to the window.
- Touch controls were tried in emulated phone sizes, not on a real phone.

## Playing

Uncover every square without a mine **and** put a flag on every mine: both are needed. A number counts the mines touching its
square. An empty area is already open at the start; nothing else is protected, and some games need a guess.

Left button uncovers; right button cycles flag, question mark and nothing; the middle button (or Shift + click) on a number with
all its flags opens the squares around; the face starts again. On a touch screen: tap to uncover or to open around a number,
hold to flag, or turn on the "Flag" button. Keyboard: arrows, space or Enter, F, N.

The field is 30×16 with 100 mines, or 12×16 from the menu. The original's `-geometry` and `-m` options are URL parameters:
`?geometry=40x20&mines=150`.

## Commands

`npm run dev`, `npm run build`, `npm start`, `npm test`, `npm run lint`, `npm run check`. If port 8080 is taken:
`node scripts/serve.mjs public 8141`.

`npm run compare` and `npm run frames` run the comparisons with the original C code; they need gcc, and `frames` an X server
(see `tools/oracle/frames.sh`). `npm run pixmaps` and `node tools/screenshots.mjs` regenerate the pixmap module and the
screenshots.

## Licence

The original is © 1993-1999 Marc Baudoin, under a permissive notice reproduced in
[`public/CREDITS.md`](public/CREDITS.md). The new code of the port is GPL-3.0-or-later.

See [`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md), [`PROVENANCE.md`](PROVENANCE.md) and
[`docs/m0-report.md`](docs/m0-report.md).
