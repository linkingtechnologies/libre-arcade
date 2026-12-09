# ONOFF: technical architecture of the original

Read from the readable sources at `cb1e2e4` (identical game code to the
competition build, see `SOURCE-PROVENANCE.md`). Behaviour statements marked
**[measured]** were confirmed in headless Chrome with the M0 harness; the
rest is from reading the code.

## Files and entry point

```
index.html        4 full-window SVGs (#title, #controls, #game, #editor, all viewBox 0 0 768 480)
                  + #dialog (editor help, HTML). Loads styles.css and index.js (type=module defer)
index.js          Scene (the level being played) and Game (state machine, main loop, URL levels)
styles.css        layout (SVG width 100%, max-height 100vh, centred), colours (--accent #333,
                  --secondary #fff, light/dark classes), walk/death/finish animations
src/body.js       Body: wraps one SVG element; x/y/width/height mirrored to rounded attributes;
                  AABB helpers (overlaps, isLeftOf, ...)
src/guy.js        the player (26x48 SVG sprite); reads left/right keys; speed 360
src/bar.js        platform: rect with layer flag on (light) / off (dark)
src/spikes.js     spike strip: rect filled with a 16-px pattern, direction up/down/left/right, layer flag
src/goal.js       the star (22x20)
src/counter.js    HUD digits drawn from SVG patterns n0..n9
src/keys.js       keyboard state (DOWN), gamepad state (PRESSED), gamepad polling loop
src/title.js      title menu: START GAME / CONTROLS / EDITOR
src/controls.js   controls screen (lights up keys and pad buttons while held)
src/editor.js     level editor (in-game and standalone)
src/levels.js     the 25 levels (data; three built with Math.random)
src/sound.js      music and SFX definitions; creates the AudioContext and starts the music at load
src/tinymusic.js  TinyMusic 1.0.0 (Kevin Ennis), ES-module form
src/sleep.js      promise that resolves after N ms, polled with requestAnimationFrame
src/create.js     createElementNS(svg) helper
src/dimensions.js WIDTH 768, HEIGHT 480
editor.html/.js   standalone editor page over all 25 levels (not in the competition build)
```

## Game states

`Game.state` is one of `title`, `play`, `controls`, `edit`; setting it shows
one top-level SVG and hides the others (`hidden` attribute). At load the
state is unset and the HTML's own `hidden` attributes leave the title
visible. Keyboard input is routed by `Game.keydown` to whichever of scene,
controls or title is visible; the editor listens on `document` itself and
ignores keys while hidden. **Space toggles the layer in every state**,
title and editor included.

Title: ArrowUp/ArrowDown move the selection (clamped, no wrap), Enter
chooses. START GAME sets level index 0 and plays. Controls: Enter returns.
In play: Escape returns to the title only for a level loaded from the URL;
Enter returns to the title only on the congratulations screen. **The menus
are keyboard-only**: a gamepad cannot start the game.

## Main loop and time

`requestAnimationFrame` drives everything. Each frame `index.js` computes
`duration = time - previous` and passes `scale(v) = Math.round(v *
duration / 1000)`: every speed is "per second" and is rounded to whole
pixels per frame. Gravity is applied as `vy += scale(120)` per frame, so the
acceleration in px/s² is itself proportional to the frame rate, and every
rounding changes with the refresh rate. **The simulation is exact only at
60 Hz**, where all scaled values are integers (6, 20, 2, 10). See
`GAMEPLAY-SPECIFICATION.md` for the measured consequences. The first frame
uses `previous = 0`; after the tab was hidden, the first frame's duration is
the whole hidden time (by code reading: movement is clamped by collision
bounds, but a guy in mid-air above a pit falls off the screen).

`sleep(ms)` (death, level advance) polls `performance.now` in rAF callbacks,
so it pauses with the tab.

## Physics and collision (Scene.tick)

1. `guy.tick`: `vx = ±scale(360)` while exactly one of left/right is held,
   else 0. Facing and walk animation classes follow.
2. `setBounds(guy)`: for each axis, the largest allowed move before touching
   the screen edges or a **bar of the current layer** that overlaps the guy
   on the other axis. Spikes and bars of the other layer are ignored.
   Screen edges bound left, right and top; the bottom bound is
   `HEIGHT - bottom + 1`.
3. `x += clamp(vx)`; recompute bounds; `y += clamp(vy)`.
4. Grounded test uses the **bottom bound computed before the vertical
   move**: `bottom === 0` means "was standing at the start of this frame".
   Grounded: `vy = up held ? -scale(1200) : 0` (and the jump sound).
   Airborne: `vy = min(scale(600), vy + scale(120))`.
5. `lost()`: guy below the screen, or overlapping a bar **or a spike** of
   the current layer. Then `death()`; else touching the goal → `advance()`.

Consequences of this order [measured]: a jump started with the key held for
one frame only rises 20 px (the next frame, still "grounded", resets `vy`
to 0); held for two frames or more it gives the full 130-px jump, and the
jump sound starts twice. Holding up while landing jumps again at once.
Toggling the layer while overlapping a bar of the new layer kills.

Spikes never block; they only kill. Their hit box is the declared rectangle;
the drawn width (up/down spikes) or height (left/right) is rounded to a
multiple of 16, so drawing and hit box can differ by up to 8 px.

## Entities and level format

A level is `[guy, goal, bars, spikes]`:

- `guy`: `[x, y]` (sprite 26×48)
- `goal`: `[x, y]` (22×20)
- `bars`: `[x, y, width, height, on]`, `on` = `1`/`true` light layer, `0`/`false` dark
- `spikes`: `[x, y, width, height, on, direction]`, direction `"up" | "down" | "left" | "right"`

Field 4 accepts numbers or booleans (level 5 uses booleans). The playfield is
always 768×480. `toJSON` methods serialise entities back to the same arrays,
which is how the editor exports.

## State, death and progress

- Level start (`index` setter): layer forced to light (`on = true`), level
  counter = index (levels completed so far), old entities removed, new ones
  created. Past the last level: guy hidden, congratulations shown,
  `playWin()`.
- Death: death sound, death counter + 1, pause, the hard-coded SVG death
  animation at the guy's position, `dying` class for 700 ms, guy back at the
  level's start. **The layer is not reset on death** (only on level start).
- Advance: goal sound, pause, `finish` class for 1000 ms, next level, 1000 ms,
  resume.
- The death counter is never reset except by reloading the page (starting a
  new game from the title keeps it).
- **No persistence**: no `localStorage`, no cookies. Progress is lost on
  reload.

## Input

- Keyboard (`event.key`, on `document`): `a`/ArrowLeft, `d`/ArrowRight,
  `w`/ArrowUp jump, Space toggle; `preventDefault` on w, a, s, d, Space and
  the arrows. The controls screen shows only W, A, D and Space.
- Gamepad (`navigator.getGamepads()[0]` only, standard mapping): 0 or 12
  jump, 14 left, 15 right, 1 toggle (edge-triggered through `onPress`).
  **The polling loop stops for good on the first frame no pad is reported**
  (`return` before re-requesting the frame) [measured with a simulated pad]:
  a pad works only if the browser already reports it on the very first
  frame. Browsers that expose a pad to a page only after a button press on
  that page would never reach the game; this was not tested with real
  hardware. Probably what the README's "your mileage may vary" refers to.
- No touch or pointer input in play.

## Audio

`src/sound.js` creates one `AudioContext` at module load and calls
`playMusic()` immediately: six looping TinyMusic sequences (bass, mid and
melody of part A, and part B whose mid and high voices fade between 1% and
9% gain every 300 ms on a `setInterval`). `playWin()` swaps to the two
winning sequences. SFX are one-shot sequences (jump, on, off, goal, death).
Each `Sequence.play()` builds one oscillator → gain → three peaking filters
→ destination and schedules every note with `setValueAtTime` (and linear
ramps where `smoothing` is set).

Under today's autoplay policy the context starts `suspended`; nothing in the
game calls `resume()`. [measured, headless Chrome, policy
`document-user-activation-required`] it switched to `running` after trusted
Enter and Space key presses, so the notes scheduled at load start from
there. Other browsers were not tested.

## Level editor

- In game: title → EDITOR. The editor starts on a fixed one-level sample
  (`[[100,300],[500,300],[[84,361,362,48,1]],[[446,401,176,8,1,"up"]]]`).
- Standalone: `editor.html` over all 25 levels (Left/Right arrows cycle).
  Not part of the competition build.
- Mouse: drag to move; drag edges and corners to resize (3-px handles); bars
  resize in 8 directions, spikes along their axis only; double-click toggles
  layer; shift-click removes.
- Keys: P new bar (48×48), S+U/D/L/R new spike (64×8 or 8×64), H help, G
  play the level (navigates to `?level=<JSON>`), C copy the level JSON to the
  clipboard (`navigator.clipboard`; not listed in the help), Escape back to
  the title.
- An 8-px grid is drawn but positions are **not snapped** (deltas are SVG
  user units from the mouse).
- No validation of any kind (a level with no floor or an unreachable goal is
  accepted).
- Bug: shift-click removal filters the list with `===` instead of `!==`, so
  the removed element is the only one kept in the editor's list: it vanishes
  from the drawing but stays in the export, and every other element of that
  kind is dropped from the export [measured: the removed sample bar was
  still exported].

## Level sharing

Only through the URL: `?level=<JSON>` loads a one-level set in play mode,
shows "PRESS ESC TO GO BACK TO MENU" and skips the title. The JSON is parsed
with `JSON.parse` and the values only reach `setAttribute`, never
`innerHTML`, so a crafted link cannot inject markup (code reading). A bad
JSON is silently ignored. There is no server, account or external service.

## Rendering

Retained-mode SVG: every entity is an SVG element whose `x`/`y`/`width`/
`height` attributes are rewritten each frame. The light/dark switch is a
class on `<body>` (`on`/`off`): CSS inverts background and foreground
(`#fff` on `#333`, or the reverse) and draws the inactive layer at 10%
opacity; the guy's face and body swap colours too. Animations are CSS: walk
(feet 0.2 s, head 0.4 s, 2 px), goal pulse (2 s), death burst (0.8 s
cycle, shown for 700 ms), and the level-end wipe where the star scales by
150 over 0.5 s. `shape-rendering: crispEdges`. The SVGs scale to
the window with their aspect ratio (16:10) preserved by the viewBox.

## Build pipeline

See `SOURCE-PROVENANCE.md`: rollup, uglify-es, html-minifier, cssnano. Not
needed to run the game: modern browsers load the ES modules directly.

## Browser APIs used

SVG DOM (`createElementNS`, `createSVGPoint`, `getScreenCTM`,
`matrixTransform`), Web Audio (`AudioContext`, oscillators, gain, biquad
filters, parameter automation), Gamepad API, Clipboard API (`writeText`),
`URL`/`URLSearchParams`, `requestAnimationFrame`, `performance.now`, ES
modules, CSS custom properties and animations, async/await. No external
service, no network request besides the page's own three files.

## Limits that come from the 13 KB jam

- Text drawn as SVG paths of the custom typeface instead of fonts and
  strings (size), which also makes in-game text hard to translate.
- Keyboard-only menus; first gamepad only; polling quirk.
- No persistence, no options, no mute.
- Minimal editor (keyboard shortcuts, no validation).
- Frame-rate-dependent integration (a simplicity choice more than a size
  one).

All of these can be removed **around** the engine without changing play:
see `RESTORATION-ROADMAP.md`.

## Can the engine be kept unchanged?

Yes. The game's own files can be served as they are, as ES modules, from
`public/`. Everything a restoration needs can be done from outside them:

- a 60 Hz fixed step: a small shim loaded before `index.js` that wraps
  `requestAnimationFrame`/`performance.now` and delivers whole 1/60-s steps
  (the M0 harness does exactly this to test the game);
- touch controls: on-screen buttons that dispatch the same `keydown`/`keyup`
  events the game reads on `document`;
- gamepad hot-plug: report an empty stand-in pad while none is connected, so
  the polling loop never stops;
- audio unlock on iOS/Safari: keep a handle on the `AudioContext` and call
  `resume()` from the first gesture;
- language, help and navigation: a shell page around the game (as Reversed
  does with an iframe).

Only the editor's removal bug, if the owner wants it fixed, needs an edit to
an original file (two characters in `src/editor.js`).
