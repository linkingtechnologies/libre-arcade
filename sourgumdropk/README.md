# SourGumdropK

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/sourgumdropk/public/index.html)**

A Kakuro (cross sums) puzzle game by Rod Gerstad (2008-2011), written in Python 2 with Tkinter. Version 2.10, ported to
JavaScript and checked against the original program.

- The whole program: 200 puzzles, candidates, lists of the combinations of a sum, hints for fifteen solving methods, error
  checking, undo, colouring, entering your own puzzle, reading and saving puzzle files, difficulty scores.
- The same actions on the original and on the port give the same windows, widget by widget (texts, colours, states, menus)
  and the same cells, over 160 scripts of play: see [`specs/port-map.md`](specs/port-map.md).
- Left out: the dialog for the appearance settings, "Uninstall" and "Quit".
- The page adds Italian, keyboard, touch with large digit buttons, a layout for phones and help. Touch was tried in emulated
  phone sizes, not on a real phone.
- The program has no sound, and neither has the port.

## Playing

Write the digits 1 to 9 so that every strip adds up to the number at its start, with no digit repeated in a strip. Left
button removes a candidate, right button sets the answer, **R** resets the cell. With the keys: arrows, 1-9 (Shift to set
the answer), R, U to undo, H for a hint. The page's help says the rest.

## Commands

`npm run dev`, `npm run build`, `npm start`, `npm test`, `npm run lint`, `npm run check`. If port 8080 is taken:
`node scripts/serve.mjs public 8147`.

`npm run translate` regenerates `public/src/original.js` from the original program, and `npm run compare` compares the port
with it. Both need Python 3.12 or older (for `lib2to3`); no window is opened.

## Licence

The original is GPL-2.0-or-later; the port is GPL-3.0-or-later.

See [`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md), [`PROVENANCE.md`](PROVENANCE.md),
[`specs/port-map.md`](specs/port-map.md) and [`docs/m0-report.md`](docs/m0-report.md).
