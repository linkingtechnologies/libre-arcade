# Xonix-Jahu

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/xonix-jahu/public/index.html)**

XONIX 1.1 by Jan Hubicka (JAHUSOFT), a Linux/X11 game of 1995 written in C, ported directly to JavaScript and checked against
the original program. It is not the other Unix `xonix`, by Torsten Schoenitz and Joerg Wunsch.

- `public/src/xonix.js` translates `xonix.c` function by function; [`specs/port-map.md`](specs/port-map.md) lists every
  difference.
- The original, compiled unchanged apart from three `exit` calls, and the port play the same scripted games: every drawing call
  and the state after every step are identical. Sample windows also match a real X server pixel by pixel.
- The page adds Italian and English, touch controls, pause, a help screen and scaling to the window.
- The background picture option of the original is ported and checked, but the page does not offer it.
- Touch controls were tried in emulated phone sizes, not on a real phone.

## Playing

Claim more than 75% of the field: draw a line into the free area and close it on claimed ground or on the edge. Every region
without a ball becomes yours. Hold an arrow key, hold an on-screen arrow, or slide a finger on the field. P or Esc pauses.

## Commands

`npm run dev`, `npm run build`, `npm start`, `npm test`, `npm run lint`, `npm run check`.

See [`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md), [`PROVENANCE.md`](PROVENANCE.md) and
[`docs/m0-report.md`](docs/m0-report.md).
