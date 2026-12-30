# ONOFF: design

*Restored* game: the authors' JavaScript is served as committed, not
re-implemented. There is no port map. There is a `reference/` folder, as an
evidence store rather than as a port's source (see "Why `reference/` is
kept").

Upstream: https://github.com/starzonmyarmz/js13k-2018 (Daniel Marino and
Brad Dunbar), MIT, snapshot commit `cb1e2e4615af6195aeb0dade06c08738511dd3b6`
(2021-10-08, "Create LICENSE"). Its game files are those of `43db207`
(2018-09-12, the last code commit), which rebuild the js13kGames 2018
competition archive byte for byte. History, licence and evidence:
[`../PROVENANCE.md`](../PROVENANCE.md) and [`../docs/m0/`](../docs/m0/M0-ARCHAEOLOGICAL-REPORT.md).

## Structure

```
public/
  index.html        toolbar page (Libre Arcade), frames game.html
  game.html         original/index.html, two paths moved, four scripts and an import map added
  src/
    fixed-step.js   the 60 Hz game clock (Libre Arcade)
    draws.js        random levels from checked seeds (Libre Arcade)
    pad.js          gamepad stand-in and pad menu buttons (Libre Arcade)
    audio-unlock.js resumes the game's AudioContext after a real gesture
    menu.js         toolbar, dialogs, language switch, key forwarding
    touch.js        touch buttons and their placement (Libre Arcade)
    editor-fixed.js the authors' editor.js with three changes (MIT, generated)
    editor-tools.js the Level menu: editor commands, export, import, share
    editor-touch.js a finger as the mouse in the editor, armed removal
    level-file.js   level file validation and share link (pure)
    menu.css        toolbar and dialog styles
    i18n.js         English and Italian strings of the toolbar page
  original/         the authors' files, as committed (index.html, index.js,
                    styles.css, editor.html, editor.js, src/*.js, LICENSE,
                    README.md)
  favicon.svg       the game's guy, redrawn from original/src/guy.js
  LICENSE           the authors' MIT licence
  LICENSE-TinyMusic-MIT.txt
  CREDITS.md
reference/onoff/    frozen evidence store, hashed in SHA256SUMS
specs/upstream.sha256   SHA-256 of every file in public/original/
```

The game is plain HTML, CSS and ES modules, rendered as SVG. The authors'
`index.html` loads `index.js` as a module, which imports the 14 files in
`src/`. It needs no build: their Rollup/Babel/Terser toolchain only made
the 13 KB contest archive. So the readable sources are what is vendored, and
the build tooling, `package.json` and lockfile stay in
`reference/onoff/original-source/` only.

`original/` is a byte-for-byte copy of the snapshot's files (the LF blobs,
pinned by `.gitattributes`). `specs/upstream.sha256` lists their hashes;
`test/reference.test.mjs` checks every file against it and checks that list
against `reference/onoff/SHA256SUMS`. No file in `original/` is modified.

`public/original/index.html` still works on its own. It is the unmodified
game, frame-rate dependent as in 2018, and the tests use it as the oracle.
Players reach the game through `index.html` → `game.html`.

## Local modifications

| File | Change and why |
|---|---|
| `game.html` (new) | `original/index.html` with exactly two substitutions: the stylesheet path becomes `original/styles.css` and the script path `original/index.js`, and `src/fixed-step.js`, `src/draws.js`, `src/pad.js` and `src/audio-unlock.js` are loaded before the game, and an import map swaps the authors' `src/editor.js` for `src/editor-fixed.js` ("Level editor"). A comment in the page says so. `test/reference.test.mjs` rebuilds the page from the original and compares it in full. |
| `src/fixed-step.js` (new) | The 60 Hz game clock, next section. |
| `src/draws.js` (new) | Random levels 12, 14 and 17 drawn only from seeds checked to be winnable: "Random levels". A deliberate change of behaviour. |
| `src/pad.js` (new) | A stand-in gamepad so that a pad connected at any time works, and pad buttons for the menus: "Gamepad". |
| `src/audio-unlock.js` (new) | Resumes the game's own `AudioContext` after a real tap, click or key press: "Audio unlock". |
| `src/touch.js` (new) | Touch buttons on the toolbar page: "Touch controls". |
| `src/editor-fixed.js` (new, generated) | The authors' `src/editor.js` with three changes, loaded in its place by an import map: "Level editor". The only file derived from the authors' code. |
| `src/editor-tools.js`, `src/editor-touch.js`, `src/level-file.js` (new) | The Level menu, touch editing, level files and share links: "Level editor". |
| `index.html`, `src/menu.css`, `src/menu.js`, `src/i18n.js` (new) | The toolbar every game here has, with the game in an `<iframe>` under it. Game (New game), Help (Instructions, Credits) and an IT/EN switch (English by default, not persisted, like the other games). The GoatCounter snippet is here, not in `game.html` or `original/`. |
| `favicon.svg` (new) | The original has no favicon. |
| every file in `original/` | Unchanged. |

### Why a frame

The game sizes its SVG to the whole window (`styles.css`). A toolbar on the
same page would cover the top of the level, and making room for it would
mean editing the authors' stylesheet. In a frame, the window the game fills
is already the space under the toolbar, so no original file changes. The
frame keeps the original's aspect: the SVG's own `viewBox` (768 × 480,
16:10) letterboxes inside it as it did in a full window.

### Why `game.html` is a derived copy

The original page loads `styles.css` and `index.js` from its own folder.
Serving it from `original/` unchanged would leave no place to load the
60 Hz clock, the draws, the pad stand-in and the audio unlock first. `game.html` is the only file that has to know both. Its
two path changes are mechanical, and the test pins them, so a reader can
trust that nothing else differs.

## Fixed 60 Hz step

**The problem.** ONOFF moves everything by `Math.round(speed * duration /
1000)` per animation frame (`scale()` in `index.js`, `duration` being the
time since the last frame). Its jump does not integrate time correctly, so
the physics depend on the display's refresh rate. Measured on the
unmodified game ([`../evidence/m0/physics-source-60-144.json`](../evidence/m0/physics-source-60-144.json)):

| Display | Walk | Held jump apex | Fall speed |
|---|---|---|---|
| 60 Hz | 360 px/s | 130 px | 10 px/frame |
| 120 Hz | 360 px/s | 65 px | 5 px/frame |
| 144 Hz | 415 px/s | 44 px | 4 px/frame |

At 60 Hz every scaled constant is a whole number of pixels per frame, and
the audit of the original identified it as the designed rate. At 120 Hz and above the guy
cannot jump over his own height (48 px), so most levels become impossible
([`../docs/m0/GAMEPLAY-SPECIFICATION.md`](../docs/m0/GAMEPLAY-SPECIFICATION.md)),
and 120 and 144 Hz screens are common today. Owner decision (2026-12-08):
run the unmodified engine at exactly 60 steps per second on every display.
This restores the designed behaviour; it is a correction, not a
rebalance.

**How.** `src/fixed-step.js` runs before the game's modules and replaces
`requestAnimationFrame`, `cancelAnimationFrame` and `performance.now`:

- `performance.now()` returns the game clock, which only ever advances by
  whole steps of 1000/60 ms. `src/sleep.js` (death and level-advance
  pauses) compares it with the rAF timestamps, so both share one clock.
- On each real display frame, the real time elapsed is added to a debt and
  turned into whole steps (with a 1 µs tolerance, so 33.333… ms is always
  two steps and never 1.999…). The first real frame runs one step, as the
  first frame of a 60 Hz display would.
- Each step calls the callbacks queued since the previous step, in order,
  with the game clock as their timestamp, exactly as a 60 Hz display would.
  A step whose callback throws does not stop the others; the error is
  rethrown asynchronously, as the native API reports it.
- Several steps in one real frame run as separate tasks (`MessageChannel`),
  so the game's `async` code (the `await sleep()` in `death()` and
  `advance()`) resumes between steps exactly as it does between two real
  60 Hz frames.
- After a gap longer than 4 steps (a hidden tab, a debugger, a stall), only
  4 steps run and the rest is dropped (`MAX_CATCH_UP`): the game pauses with
  the tab instead of fast-forwarding through a level. The consequence is
  that below 15 frames per second the game runs slower than real time
  instead of skipping.

**One consequence.** A step reads the keys held at that moment, as a
60 Hz frame did. So a key pressed and released within one step (under
16.7 ms) can go unseen, on any display, exactly as it could on the original
at 60 Hz. On a 144 Hz display the original saw such a tap, because it ran a
tick every 6.9 ms. Real key presses last far longer, and Space acts on its
`keydown` (below), so a toggle is never missed.

**What stays as the authors made it.** Key handling (`src/keys.js` and the
`keydown` handlers in `index.js`) still runs on the browser's events, not on
the steps. In particular Space toggles the layer in its `keydown` handler
at once, between steps, as it always did. On a display faster than 60 Hz a
toggle can therefore be seen before the next step, exactly as on the
original at 60 Hz with a key pressed between two frames.

**Verified** by `test/fixed-step.test.mjs` and the gameplay suites (next
section). The restored `game.html` runs under a simulated display at 30,
50, 60, 75, 90, 120, 144, 165 and 240 Hz. After every display frame its
state is compared with the unmodified `original/index.html` under a 60 Hz
virtual clock, at the same game step, with the same inputs applied at the
same steps. State means the guy's position, visibility, layer, body
classes, death and level counters, and the visible screen; the sounds
started are compared too (order, step, notes). Cases covered in
`fixed-step.test.mjs`:

- a physics course (walk, held and tapped jump, toggles through a dark
  wall, death on spikes, goal) at every rate, with 5 s of display giving
  300 ± 1 steps;
- levels 1, 13, 15 and 25 with seeded random key presses, at 30 and
  144 Hz (every level at 60, 75 and 144 Hz in the gameplay suites);
- a 5 s stall, giving exactly 4 steps and no death.

Every compared frame is identical. The only frames skipped are those
between an input and the next step on a display faster than 60 Hz (the
Space toggle above), where the oracle, recording once per step, has no
state to compare with; the test fails if more than 10 % of frames are
skipped. A real-time play-through of levels 1 to 3 in headless Chrome, with
Chrome's own `requestAnimationFrame`, cleared all three without a death,
with the game clock tracking real time (1.000 game ms per real ms):
[`../evidence/m1/play-levels-1-3.txt`](../evidence/m1/play-levels-1-3.txt).

## Gameplay and level parity

Three suites play the original and the restored page side by side, with the
method above:

- `test/levels.test.mjs`: each of the 25 levels, and 15 other draws of
  the random levels 12, 14 and 17, is played to its goal on the original,
  then on the restored page at 144 Hz (90 Hz for the draws).
- `test/replay.test.mjs`, the whole game: from the title through all 25
  levels without a death, on the original and on the restored page at 60,
  144 and 240 Hz.
- `test/replay.test.mjs`, the pauses: death and level-change timings to
  the step.
- `test/replay.test.mjs`, mechanics: toggling inside a bar, onto spikes
  and in mid-air, the layer and the vertical speed kept through a death,
  each event's sound.
- `test/replay.test.mjs`, collision: three 900-step runs of random keys
  on every level.

**Winning inputs.** The original has no recorded solutions, so
`tools/m2/model.mjs` finds them. It transcribes one 60 Hz step of the
original (`Scene.tick`, `setBounds`, `lost`, the goal check, `Guy.tick`)
and searches breadth-first over every keyboard input a step can see: left,
right or neither, jump or not, toggle or not. The shortest paths it finds
are stored in `test/fixtures/solutions.json`. They are frame-exact machine
inputs, not a person's play: some toggle on a precise step. The model is
not trusted on its own. The tests replay every path on the unmodified
original, whose position and layer must equal the model's at every step,
and which must end on the goal with no death.

**The whole game.** The original keeps the guy's vertical speed `vy`
across a level change (and a death: `reset()` reloads only x and y), so
each level of the whole-game replay is solved from the speed the previous
one ended with. Most levels start with the guy still falling at 10 px per
step. The next level's inputs start on the step after `advance()`'s
second `sleep(1000)` ends. That step is computed with the same float clock
the game uses (repeated addition of 1000/60 ms), which makes each pause 60
or 61 steps. The test checks the level counter and the `finish` class at
those exact steps on the original.

**Random levels.** Levels 12, 14 and 17 are drawn with `Math.random` when
the game loads, so a player meets a different draw on every visit.
`tools/m2/random-levels.mjs` measured how often a draw can be won at all:
not always (next section). In the comparisons, the oracle runs
`src/draws.js` too, injected before its first script, so both pages draw
from the same numbers. The whole-game comparison plays the same draws on
both pages and shows it.

## Random levels

**The problem.** The original draws levels 12, 14 and 17 anew at every page
load. Over 400 draws of each, level 14 could not be won in 3.75 % of them
and level 17 in 1.25 %, from any starting speed: about one game in twenty
deals a level nobody can finish
([`../docs/m2/M2-REPORT.md`](../docs/m2/M2-REPORT.md)). The original has no
way past a level, and starting again means level 1. This was so in 2018 too:
the generator is the authors' own, in the competition build and the hosted
copy alike.

**The decision.** Owner decision (2026-12-08): draw only winnable levels,
without touching the original files. Unlike the 60 Hz step, this is not a
return to designed behaviour (nothing says the authors knew). It is a
deliberate, documented change, made because a level that cannot be finished
in a game without saves costs the player the whole game.

**How.** `levels.js` is the only original file that calls `Math.random`
(the test checks it), and it does so only while the module loads.
`src/draws.js` runs before it and:

1. picks one seed from `SEEDS`, a list of 256, with the browser's own
   `Math.random`;
2. makes `Math.random` a mulberry32 generator from that seed.

`levels.js` then draws exactly as it always did, from those numbers.
New game reloads the page and picks again.

**The list.** `tools/m2/verify-seeds.mjs` checked mulberry32 seeds from 1
upwards with the original `levels.js`. A seed passes when levels 12, 14 and
17 can each be won from every vertical speed the guy can carry into a
level: −20 to 10 px per step, since the speed survives a level change.
`tools/m2/make-draw-seeds.mjs` writes the first 256 that pass into
`draws.js`. The checked range, the seeds that failed and why are in
[`../evidence/m2/draw-seeds.json`](../evidence/m2/draw-seeds.json).

The check is the search of `tools/m2/model.mjs`, a model of the original's
step. That model matched the original at every step of every path replayed
in the gameplay suites, and for level 17 an independent hand rule agrees with it on 400
draws. The tests re-check the seed they play, play its draws to the goal on
both pages, and check that `draws.js` lists exactly the seeds that passed
and computes mulberry32 as the tools do.

**What it changes.** The three levels look and play as the authors' generator
makes them, but a game now meets one of 256 combinations instead of any
possible draw, and never an unwinnable one. Everything else is untouched:
the other 22 levels, physics, timings and sounds.

## Analytics

The collection's GoatCounter snippet (`AGENTS.md`) is in `index.html` only,
just before `</body>`. Owner decision (2026-12-08) keeps it, overriding
the restoration brief's no-analytics rule on this one point. `game.html`
and `original/` load nothing remote, and the test checks both. There is no
Content-Security-Policy, so nothing needs widening for it.

## Why `reference/` is kept

`AGENTS.md` gives restored games no `reference/`, because `public/` already
is the original code. Here the investigation needed more than the code to prove what the
original is:

- the competition archive and its byte-for-byte rebuild;
- the full git history as a bundle;
- the copy hosted by js13kGames;
- the GitHub API and contest-page snapshots;
- TinyMusic's own licence at the vendored commit.

Owner decision (2026-12-08) keeps them in `reference/onoff/`, frozen and
hashed in `SHA256SUMS`, as an evidence store. It does not hold a second copy
of the code the page serves, and nothing in `public/` loads from it.

## Gamepad

Owner decision (2026-12-08): fix the gamepad around the engine.
`original/src/keys.js` polls `navigator.getGamepads()[0]` once per
animation frame and, if it is `null`, returns without asking for the next
frame. Browsers report a pad only after its first button press, so in the
original a pad works only if it was connected and pressed before the page
loaded; one plugged in or woken later is never read. Its menus answer the
keyboard only.

`src/pad.js`, loaded by `game.html` before the game's modules:

- defines `navigator.getGamepads` so that slot 0 is the first connected
  pad, or a stand-in with every button released. The game's loop then
  never sees `null` and keeps polling; with no pad, the stand-in leaves
  its state exactly as the original's (no button pressed);
- turns button presses into the keys the menus read, on the menu screens
  only. Title: d-pad up/down = arrows, A or Start = Enter, Back = Esc.
  Controls screen: d-pad up/down = arrows, Start or Back = Enter (Enter is
  that screen's only way out). Final screen: A or Start = Enter. In play
  and in the editor: Back = Esc (leaves a shared level, or the editor).
  A is not Enter on the controls screen, which lights up the pad's buttons
  as they are pressed;
- hides from the game a button that has just acted as a menu key, until it
  is released, so A pressed to start a game does not also make the guy
  jump.

Its polling loop is queued before the game's, so in each 60 Hz step the
menu keys and the masks are settled before `keys.js` reads the pad. The
key events are dispatched on the game's document, exactly where a keyboard's
arrive. In play, the pad is the original's own mapping (d-pad, A to jump, B
to switch layer through the original's `onPress` handler), unchanged.

A pad is read once per step, so it cannot switch the layer on two steps in
a row: B has to be seen released in between. Space can, being an event.
Three of the fewest-step solutions do so; the input replay that every input
plays (`test/fixtures/input-replay.json`) is searched with
`tools/m2/model.mjs`'s `toggleGap` option instead. The sound of a pad
toggle is started in the step that a Space press would precede, on the
other side of the same step boundary; the tests allow exactly that
one-step difference in the sound log and nothing else.

Not tested with a real gamepad: the tests simulate one through
`navigator.getGamepads`, plugged in after the game started.

## Touch controls

Owner decision (2026-12-08): buttons that change role. `src/touch.js`
adds four buttons to the toolbar page, outside the frame:

| Screen | Left pair | Right pair |
|---|---|---|
| playing a level | ◀ (ArrowLeft), ▶ (ArrowRight) | ◐ (Space), ▲ (ArrowUp) |
| title, controls, editor, final screen | ▲ (ArrowUp), ▼ (ArrowDown) | Esc (Escape), OK (Enter) |

- They send the game's document the same `keydown` and `keyup` a keyboard
  would, so the original reads them as keys; nothing in the game changes.
- The key is chosen when the finger lands, from the screen the game shows
  then (`LibreArcade.screen()`, from the original's `hidden` attributes),
  and released with that finger, so a role change never leaves a key held.
  The labels follow the screen through a `MutationObserver` on those
  attributes.
- Every finger is a separate pointer, so walking, jumping and switching
  work together. No auto-repeat: one tap of ◐ is one Space press.
- Placement keeps the picture 16:10 and unstretched. Below it when the
  screen is taller than 16:10 (the frame then shrinks to the picture, at
  the top); beside it when wider; translucent over its bottom corners when
  neither leaves 48 px buttons (a 16:10 tablet, for example). Measured in
  the tests at 390 × 844, 844 × 390 and 1280 × 800.
- They appear on a device with a coarse pointer, or after the first touch
  on either page. A keyboard and mouse player never sees them.
- No scrolling, zooming, text selection or long-press callout: the toolbar
  page sets `touch-action: none` (dialogs may still scroll), and sets the
  same on the game page's root element from outside when it loads, with
  `user-select: none`. A pinch leaves the page at scale 1 (tested).
- The buttons take no focus (`tabindex="-1"`, `preventDefault` on
  `pointerdown`), so a keyboard keeps working in the game frame.

In the editor these buttons are hidden (`pad.dataset.screen`, `menu.css`):
the Level menu and touch editing take their place ("Level editor").

## Level editor

The in-game editor (title, EDITOR) is the authors' `src/editor.js`, which
reads the mouse and the keyboard only. This restoration keeps it and adds what the
original lacked; the editor's three problems and what was done about each.

**The removal bug.** Shift-click removal calls `bar.remove()` and then
filters the list with `===` where `!==` was meant, so the list keeps only the
removed item and the next export (G, C) loses every other platform or spike
strip. The drawing is right and the export is wrong, which is why nobody saw
it. Owner decision (2026-12-08), "derived copy": `original/src/editor.js` stays
byte-exact (it is hashed, and the oracle runs it), and `game.html` loads a
derived copy instead through an import map:

```html
<script type="importmap">{"imports": {"./original/src/editor.js": "./src/editor-fixed.js"}}</script>
```

`src/editor-fixed.js` is generated by `tools/m4/editor-fixed.mjs` (each
substitution must match exactly once) and `test/reference.test.mjs` rebuilds
it from the original and compares it in full. Three differences, nothing
else: its imports point into `../original/src/` (so the game and the editor
share one module instance of `bar.js`, `guy.js`, …); the two `===` become `!==`;
and the editor registers itself as `window.LibreArcade.editor` (one line, the
bridge below). It carries the authors' MIT notice with a header saying so.

Import maps need Chrome 89, Firefox 108 or Safari 16.4. In an older browser
the map is ignored: the authors' editor runs as in 2018, shift-click
removal is still broken, and the Level menu has nothing to talk to. The
menu then disables its items and says why (tested by removing the map from
the page in flight). The game itself is unaffected.

**The bridge.** Export and import use the editor's own code, not a second
parser: export is `JSON.stringify(editor)` (its `toJSON()`, the text G puts
in the address); import sets `editor.levels = [level]` and `editor.level = 0`,
which is how the editor loads a level (so the drawing, the guy, the star,
the platforms and the spikes are all rebuilt by the authors' code). The
file format is therefore the authors' level array,
`[[guyX,guyY],[goalX,goalY],[[x,y,w,h,layer]…],[[x,y,w,h,layer,dir]…]]`, as in
`levels.js`, with no wrapper and no trailing newline: a file, a `?level=` link and
the G key carry the same text. `level-file.js` checks a file before it is
loaded (two numbers each for the guy and the star, five numbers and a layer
for a platform, a direction up, down, left or right for a spike, magnitudes
up to 5000, at most 200 of each, at most 64 KB; `true` and `false` accepted as layers)
and a refused file shows a message naming the first thing wrong; the
editor is left as it was. An imported level opens in the editor from any
screen.

**The Level menu** (`editor-tools.js`). Open the editor; Add platform; Add
spikes ▲ ▼ ◀ ▶; Remove; Play this level; Back to the title; Editor commands;
Import from file; Export to file (`onoff-level.json`); Share link. The
editor commands send the editor the key events a keyboard sends (P, S held
with U, D, L or R, G, Escape), so the authors' code does the work; they exist
for touch screens and as a menu. Export and Share also work while a level
from a `?level=` link is being played (the text is the link's own). The menu
follows the screen the game shows through `LibreArcade.screen()`.

**Share link.** `index.html?level=<JSON>` on the page's own address, built
with `URLSearchParams` like the original's G key; `menu.js` hands
`location.search` on to the game frame, so the link opens the level directly
(the frame's static `src` starts `game.html` once without it, and the script
retargets it; harmless, and the plain page needs no script to find its game).
A link made by the original game (`original/index.html?level=…`) carries the
same query, so replacing the path is enough: tested against the original
frame by frame. The Copy button uses the Clipboard API and falls back to
`execCommand` and then to a message to select and copy by hand (the
authors' own C key needs a secure context and fails silently on plain http).

**Touch** (`editor-touch.js`). The first finger becomes `mousedown`,
`mousemove` and `mouseup` on the game document, with the coordinates of the touch;
two taps within 400 ms and 30 px on the same item become `dblclick` (layer);
the browser's own mouse emulation is suppressed. Level, Remove arms the next
click or tap on an item as a shift-click (one removal, then it disarms;
pressing the button again disarms it; the same button works with a mouse
for anyone who prefers it). Real touch devices were not tried; the
tests drive Chrome's touch input through the DevTools protocol.

**What was not done.** The authors' own instructions panel (H) stays in
English as drawn; the Editor commands dialog is the full list in both
languages. The standalone `original/editor.html` stays as published.

## Audio unlock

The original creates its `AudioContext` when it loads and starts the music
at once. A browser keeps such a context suspended until the page asks to
resume it after a real gesture; the original never asks. Chrome resumes it
by itself after a real key press in the game page, but a tap on a touch
button or a key handed over by the toolbar page is not a gesture in the game
page, and with `--autoplay-policy=document-user-activation-required` (the
web's rule) the music stayed silent.

`src/audio-unlock.js` (in `game.html`) records the contexts the game
creates and resumes them after a real tap, click or key press in the game
page; `menu.js` asks it to do the same after one on the toolbar page. It
plays nothing the game did not start. The test proves both paths, with a
control in which `resume()` is disabled and the context stays suspended
after the same tap.

Safari, Firefox and real phones were not tried. The test runs muted, so it
checks the context's state, not audible sound.

## Known original behaviours, kept

- **Editor: Left and Right arrows reload the sample level** and discard the
  edits, as in the original. The editor help says so.
- **No progress saving, no own-level saving**: owner decision (2026-12-09). Nothing is
  stored in the browser; a level is kept as a file or a link.
- **A key held while the window loses focus** stays held until pressed and
  released again (the original listens to `keyup` only), as it always did.

## Toolbar page details

- **New game** reloads `game.html` without a query string. The original has
  no way back to the title from inside a level but a reload, and this also
  leaves a level opened through a shared `?level=` link.
- **Focus.** After any toolbar action the game frame gets focus back. If the
  toolbar page itself still has focus (nothing in it selected), the game
  keys (WASD, arrows, Space, Enter, Escape and the editor letters) are
  passed to the game's document, which is where the game listens.
- **Instructions** describe the keys, the layer rule, deaths, the touch
  buttons, the gamepad (with its menu buttons) and the editor's keys, including C (copy the level code), which
  the authors' own help screen does not list. The in-game words (START GAME,
  CONTROLS, …) are drawn in the authors' pixel typeface as SVG paths, so
  they stay in English: owner decision (2026-12-08). Drawing Italian
  words in that typeface would be new art. The toolbar, instructions,
  credits and the touch buttons' labels are in both languages.
- **Sound** resumes after a real gesture on the toolbar page too (see
  "Audio unlock").

## Release check and catalogue

- No archive is made: `npm run build` (a verbatim copy of `public/` in
  `game/`, nothing bundled or transformed) is what a deployment takes, as in
  the other games. A ZIP with a server and a note was built and tested during
  the release, then removed at the owner's request.
- `test/release.test.mjs` builds, checks that `game/` holds exactly
  `public/`'s files byte for byte (and none of `reference/`, `specs/`,
  `test/`, `docs/`, `evidence/`, the tools or `node_modules`), copies it into a
  new empty folder, serves that with `scripts/serve.mjs` and plays it in
  headless Chrome in real time (title, Enter, walking, language,
  instructions, the corrected editor loaded) while refusing every request
  that leaves the site, as if offline. Nothing may fail or answer 4xx/5xx,
  and the only request that leaves is the visit counter's script.
- The collection's catalogue got a card in the root `index.html` (platform,
  2018, picture `screenshots/01-in-play.png`), a row in the root
  `README.md` games table, a row in its sources and licences table and
  ONOFF in its list of vendored MIT code. `screenshots/` holds the
  pictures (`tools/m5/screenshots.mjs`, headless Chrome, real time).
- `STORY.md` is the short narrative for visitors, written from this
  folder's own records.

## Not changed on purpose

- The original title, art, typeface, colours, 16:10 aspect, music, sound
  effects, the 25 levels and their order, the death and level-advance
  timings. The authors' generator for levels 12, 14 and 17 is unchanged;
  only the numbers it draws from are.
- `original/editor.html`, the standalone editor page, stays as published
  (its G key and help text do not match the in-game editor; see
  `docs/m0/LEVEL-EDITOR-AUDIT.md`).

## Page heading

`public/index.html` carries an `<h1>` with the game's name, hidden from sight, so that screen readers and search
engines find a heading. Nothing else in the page changes.
