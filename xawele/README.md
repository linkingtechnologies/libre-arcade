# Xawele

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/xawele/public/index.html)**

Jean-Paul Berroir's awele (a mancala game) of December 1995, "AWELE 1.0", written in C and Tcl/Tk for Unix. Ported to
JavaScript and checked against the original program.

- The whole program: the drawn board with the seeds moving hole by hole, six levels, the preview of where the last seed
  falls, one move of undo, the rules in English and French.
- The computer plays the same moves as the original's C code: 98,154 commands of 1,000 games, all equal. The window
  matches the original script's at every redraw over 200 scripts of play: see [`specs/port-map.md`](specs/port-map.md).
- Added: a line under the window that says who won (the original says nothing), Italian, touch, keys, a layout for phones
  and help.
- Left out: "Quit".
- Touch was tried in emulated phone sizes, not on a real phone. The program has no sound, and neither has the port.

## Playing

Choose a hole of the bottom row; capture by leaving 2 or 3 seeds in the computer's row. Middle or right button (or press
and hold) shows where a hole's last seed would fall. With the keys: 1-6, Shift for the preview, U to undo. The page's help
says the rest.

## Commands

`npm run dev`, `npm run build`, `npm start`, `npm test`, `npm run lint`, `npm run check`. If port 8080 is taken:
`node scripts/serve.mjs public 8148`.

`npm run compare` compares the port with the original. It needs Windows with WSL and `gcc` (for the original C code) and
Python 3.12 with tkinter (to run the original script; its window stays hidden). `node tools/rules.mjs` takes the two rules
texts from the original script again.

## Licence

The original carries a permissive notice, in [`public/CREDITS.md`](public/CREDITS.md); the port is GPL-3.0-or-later.

See [`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md), [`PROVENANCE.md`](PROVENANCE.md),
[`specs/port-map.md`](specs/port-map.md) and [`docs/m0-report.md`](docs/m0-report.md).
