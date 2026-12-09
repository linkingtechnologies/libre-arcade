# ONOFF: M3 report (touch, gamepad, audio, layout, languages)

Date: 2026-12-09. Scope: [`../m0/RESTORATION-ROADMAP.md`](../m0/RESTORATION-ROADMAP.md),
"M3", and the M3 rows of [`../m0/PARITY-TEST-PLAN.md`](../m0/PARITY-TEST-PLAN.md).
Owner decisions taken before the work (2026-12-08): D4 stand-in pad and pad
menu buttons, D9 keep the in-game words in English, D12 touch buttons that
change role. Nothing was committed, pushed or published. No file in
`public/original/` changed.

## Result

**M3 acceptance met**, with the limits listed under "Not tested".

| Acceptance criterion (roadmap) | Evidence | Status |
|---|---|---|
| The same replay driven by keys, touch and a simulated pad gives identical traces | `test/input.test.mjs`: one whole game (title through level 25, no death, 5,232 steps) played three ways; each equals the unmodified original at every display frame, sounds included; the three traces equal each other | met |
| No distortion at 390 × 844 and 1280 × 800 | `test/shell.test.mjs`: the picture keeps 16:10 with the same scale on both axes, wholly on screen, at 390 × 844, 844 × 390 and 1280 × 800 (touch and not) | met |
| All interface text in both languages | `test/reference.test.mjs` (every key in both languages), `test/shell.test.mjs` (help and touch labels switch) | met |

`npm run check`: lint clean, **172 tests passed**, 0 failed (3 min 14 s on
the development machine).

## What was added

All Libre Arcade code, GPL-3.0-or-later; details and reasons in
[`../../specs/design.md`](../../specs/design.md).

- **`public/src/touch.js`** (toolbar page). Four buttons: ◀ ▶ ◐ ▲ in play,
  ▲ ▼ Esc OK on the menu screens. They send the game's document the same
  key events a keyboard does. Multi-touch, no auto-repeat, no focus taken.
  Placed below the picture (portrait), beside it (landscape) or translucent
  over its corners (16:10 screens). Shown on a coarse pointer or after the
  first touch.
- **`public/src/pad.js`** (in `game.html`). A stand-in pad keeps the
  original's polling loop alive, so a pad connected at any time works. Pad
  buttons drive the menus (d-pad, Start, A on the title and final screens,
  Back). A button used as a menu key is hidden from the game until
  released.
- **`public/src/audio-unlock.js`** (in `game.html`) and a hook in
  `menu.js`. The game's own `AudioContext` resumes after a real tap, click
  or key press on either page.
- **No scroll or zoom**: `touch-action: none` on the toolbar page (dialogs
  still scroll) and, set from outside at load, on the game page's root,
  with text selection and callouts off.
- **`game.html`** loads the two new scripts. The test rebuilding it from the
  original was updated to the exact new text.
- **Texts**: instructions rewritten for touch, gamepad and the editor (which
  needs a mouse and keyboard), touch button labels, credits; English and
  Italian.

## Method and findings

**Three inputs, one replay.** A gamepad is read once per 60 Hz step, so it
cannot switch the layer on two steps in a row; Space, an event, can. Three
of M2's fewest-step solutions do (levels 10, 15, 22). The M3 replay is
searched with a new `toggleGap` option of `tools/m2/model.mjs` (default off,
M2 results unchanged), by `tools/m3/make-input-replay.mjs`, into
`test/fixtures/input-replay.json`. It is played 30 steps late, with the
simulated pad plugged in at step 10, after the original's loop has already
seen no pad.

- **Keys**: key events on the game page, as in M2.
- **Touch**: pointer events of type touch on the toolbar page's buttons,
  with the game in its frame.
- **Pad**: button states in a simulated `navigator.getGamepads`. A release
  in the same step as its press is made one step later (a pad read once per
  step would not see the press otherwise).

All three equal the original frame by frame. The pad's toggle sounds are
recorded one step later than the keyboard's. B is read at the start of the
step that a Space press precedes: the same moment, on the other side of the
step boundary. The test allows exactly that difference and checks that it
affects every toggle sound and nothing else.

**Gamepad hot-plug** (`test/input.test.mjs`). With the pad plugged in after
the start, the original's guy does not move when right is held; the
restored page's walks, exactly as far as the original's does with a pad
present from the first frame.

**Pad menus**: d-pad down selects CONTROLS, A opens it, A there lights the
jump button and stays, Back returns, Start starts a game. A held from the
title does not jump; pressed again, it does.

**Real touch** (`test/shell.test.mjs`, DevTools touch events in a 390 × 844
touch emulation). OK starts the game. Two fingers on ▶ and ▲ send
ArrowRight and ArrowUp down together, the guy walks, both are released.
A held ◐ switches the layer once. No button takes the focus. A pinch leaves
the page at scale 1.

**Audio.** Chrome started with `--autoplay-policy=document-user-activation-required`,
the web's rule. Before any gesture the game's context is suspended. A real
tap on OK starts it; so does a real key pressed on the toolbar page.
Control: with `resume()` disabled on the context, the same tap leaves it
suspended (checked for 2 s in the test, 3 s in a separate probe), so the
unlock is what starts the sound. Starting the output took more than 300 ms
in this environment; the test waits up to 3 s.

**Focus**: after a dialog closes and after the language button, the
keyboard focus is in the game frame.

**Screenshots** (`tools/m3/screenshots.mjs`, `evidence/m3/`, headless
Chrome with size and touch emulation, device scale 1):

- portrait 390 × 844, title and level 1: buttons below;
- landscape 844 × 390, level 1: buttons beside;
- portrait, help dialog in Italian;
- 1280 × 800 with touch, level 1: translucent buttons over the corners;
- 1280 × 800 without touch, level 1: no buttons.

## Changes to tooling

- `tools/m2/model.mjs`: `solve()` gains `toggleGap` (off by default; the
  key also records the last toggle, which leaves the default search and its
  results unchanged; M2's tests still pass).
- `tools/m0/harness.mjs`: `close()` no longer waits more than 2 s for the
  reply to `Browser.close`. A lost reply had left a test run hanging with
  Chrome processes behind.
- `test/support/browser.mjs`: `runDisplay` and `compareWithOracle` take a
  `transport` (keys, touch, pad); `openShell` opens the toolbar page with
  its frame on a given query.

## Not tested

- **Real devices**: no phone, tablet, real touch screen or real gamepad was
  used. Touch is DevTools touch emulation; the pad is simulated through
  `navigator.getGamepads`. How a given phone renders the buttons, and how a
  real pad reports its buttons (only the standard mapping is assumed, as in
  the original), remain for M5.
- **Browsers**: Chrome only (headless, Windows). Safari's audio rules
  (including iOS's "interrupted" state, which the unlock handles but was
  never seen) and Firefox are untested.
- **Audible sound**: the tests run muted and check the context's state, not
  what is heard. The test plan's manual listening check was not done.
- **Device scale**: the plan asks for 390 × 844 at 2×; the tests use 1×.
  The layout is in CSS pixels, so the scale should not change it, but this
  was not run.
- **Safe-area insets** (notches): the buttons' CSS margins include them,
  the placement arithmetic does not. Not tried on a device with a notch.
- **The editor on touch**: left as a mouse-and-keyboard feature, as in the
  original; the instructions say so. On the editor screen the touch
  buttons are the menu set (▲ ▼ Esc OK), of which only Esc (back to the
  title) does anything there.

## Open for later milestones

- M4: the editor's removal bug (D3), editor documentation and level
  import/export, optional progress saving (D11).
- M5: real browsers and devices, offline and clean-folder deployment,
  catalogue entry.
