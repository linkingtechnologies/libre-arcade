# Port map: xonix.c to JavaScript

Source: `reference/debian/xonix-jahu_1.1.orig.tar.gz` (identical to the
author's 1.1). Translation: `public/src/xonix.js`.

**Level of verification: 1, executable oracle.** See "How it was checked".

## Functions

| C | Line | JavaScript | Notes |
|---|---|---|---|
| `zjistipocet` | 142 | `zjistipocet` | The host gives the number of pictures |
| `nactidalsi` | 152 | `nactidalsi` | One `rand()` per picture, as with a folder holding only GIFs |
| `FatalError` | 173 | none | Belongs to the GIF loader |
| `nahraj` | 179 | `nahraj` | The picture arrives already decoded |
| `resizni` | 214 | `resizni` | Same Bresenham steps, on 32-bit pixels |
| `koule` | 284 | `koule` | Same formula; `(float)` kept with `Math.fround` |
| `ColorNameToPixel` | 354 | `COLORS` table | Values of the author's `Xonix.ad` |
| `ColorRGBToPixel` | 367 | `ColorRGBToPixel` | Only the quantisation; allocation cannot fail here |
| `nastavprisery` | 395 | `nastavprisery` | |
| `napis`, `displaytext` | 404, 412 | same names | |
| `draw` | 419 | `draw` | `goto preskoc` / `neprezkoc` / `ko` as flags and a labelled block |
| `vypln`, `kresli` | 756, 773 | same names | |
| `konec1` | 818 | `konec1` | generator |
| `drawgame`, `drawdalsi` | 835, 845 | same names | |
| `dalsi`, `GameOver` | 863, 909 | same names | generators |
| `pohyb` | 936 | `pohyb` | generator; `goto restart` is a labelled loop |
| `pokus` | 1089 | `pokus` | generator; `yield` is `XNextEvent` |
| `nakresli_demo` | 1220 | `nakresli_demo` | generator |
| `main` | 1269 | `main` | Options and resources are not ported |
| `xgifload.c`, `xgif.h` | | none | Not ported, on purpose (licence) |

`public/src/machine.js` plays the part of the event queue and the one-shot
timer. `public/src/screen.js` plays the part of Xlib.

## Differences from the C

| What | C | Port |
|---|---|---|
| `st` in `draw()` | Can be read before being set | 0, as in Debian's fix |
| Arrow keys | Modifier state passed to `XLookupKeysym` as a column | The key itself |
| Window resize | Cells grow with the window | Cells stay 10 pixels; the page scales the canvas |
| Auto repeat | X repeats a held key | Repeats ignored |
| Background GIF | Read from a folder | Code ported and checked; the page does not offer it yet |
| Display | 8-bit X server only | Any browser |
| Language | English | Italian or English; `text-layer.js` translates what reaches the screen, `xonix.js` is unchanged |
| "Press any key" | A key | On a touch screen "Tap to continue"; a tap counts as a key |
| Touch | none | Four buttons, or a finger slid on the field; both become the same key press and release |
| Pause and help | none | Page buttons (P or Esc); leaving the tab pauses a game in progress |

## Kept as they are

- No safe border at the start; pushing the line against the edge closes it.
- The first game of every run places the balls from the same seed; from the
  next level on the seed is the clock.
- The level screen shows "Up to limit" points twice as large as those added.
- The status line shows the title screen's copyright until something changes it.
- Descenders of the status line are cut by the bottom of the window.
- A game over at level 1 does not restart the ball loop of that tick.

## How it was checked

1. **State and drawing calls.** `tools/oracle/` links the unchanged `xonix.c`
   (three `exit ()` calls given an argument) with a stand-in for Xlib, the
   timer and the clock. `tools/compare.mjs` plays 11 scripted games in both
   and compares every drawing call and the state after every step: all are
   identical, with level changes, game overs, the speed doubling and the GIF
   background included.
2. **Pixels.** `tools/pixels.mjs` and `tools/oracle/replay.c` draw the same
   calls with a real X server at 8 bits and compare whole windows with
   `screen.js`: 83 pictures from five scenarios, no differing pixel.

`npm test` repeats the first check against recorded hashes, without a C
compiler. To record them again:

```sh
sh tools/oracle/build.sh /tmp/xonix-oracle
node tools/compare.mjs --write-fixtures
```

(on Windows, build inside WSL and run `compare.mjs` with Windows' Node).

## Not covered by the comparison

- Timing: how long a tick really lasted on a 1995 machine, and a signal
  arriving in the middle of drawing.
- The pixels of the background GIF (its copy calls are compared).
- `main.js`, `touch.js`, `text-layer.js`, `i18n.js`: keyboard, touch, frame
  loop, canvas and translation are new code. Tried in a desktop browser and in
  emulated phone sizes, not on a real touch device.
