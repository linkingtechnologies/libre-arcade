# ONOFF: gameplay specification and behavioural baseline

## How this was measured

`tools/m0/harness.mjs` drives an **unmodified** build in headless Chrome
(Chrome on Windows, `--headless=new`) over the DevTools protocol. Before any
page script runs it replaces `requestAnimationFrame` and `performance.now`
with a virtual clock and `Math.random` with a seeded LCG; keys are
`KeyboardEvent`s dispatched on `document` on chosen frames; state is read
from the DOM only (guy position, body classes, counters), so the same probe
reads the readable sources, the minified zip and the hosted copy.

Verification level (`AGENTS.md` hierarchy): **level 1, executable oracle**.
The original itself is run; nothing below is inferred from a rewrite.

Evidence files in `evidence/m0/`:

| File | Content |
|---|---|
| `physics-zip.json` | movement, jump, fall, death, advance, layer behaviour of the competition zip at 30, 50, 60, 75, 90, 120, 144, 165, 240 fps |
| `physics-source-60-144.json` | the same for the readable sources at 60 and 144 fps: identical to the zip's |
| `replay-60fps-seed1.json` | 25 levels × 900 frames, one input script per level, sources vs zip vs hosted |
| `replay-144fps-seed2.json` | 25 levels × 2160 frames at 144 fps, other random-level seed |
| `probe-{source,zip,hosted}.json` | menus, editor export, gamepad, audio state and console errors over http and `file://` |
| `screenshots-zip/` | reference pictures (title, controls, editor, levels 1, 9, 15, 17, 25 in both layers, congratulations) and the network request list |

### Cross-build result

On every one of the 25 levels, under a pseudo-random input script (walking
both ways, jumping, toggling; deaths and two goals reached), the readable
sources, the competition zip and the hosted copy produced **identical
per-frame states** at 60 fps (900 frames each) and at 144 fps (2160 frames
each). Together with the byte-identical rebuild, this makes the readable
sources a valid stand-in for the submission in every later comparison.

## Controls (verified in code and by probe)

| Action | Keyboard | Gamepad (pad 0, standard mapping) |
|---|---|---|
| Left | A, ArrowLeft | button 14 (d-pad left) |
| Right | D, ArrowRight | button 15 (d-pad right) |
| Jump | W, ArrowUp | button 0 (A / cross), button 12 (d-pad up) |
| Toggle layer | Space | button 1 (B / circle), on press |
| Menus | ArrowUp, ArrowDown, Enter | none |
| Back to menu | Escape (URL levels only), Enter (congratulations) | none |

The controls screen documents W, A, D, Space and the pad; the arrow keys
work but are not shown. Pressing left and right together stops the guy.

## Baseline at 60 Hz (the designed rate)

At 60 Hz every scaled constant is a whole number of pixels per frame, and
real rAF jitter (±0.3 ms) does not change the rounding, so the original is
deterministic in practice. **This is the behaviour to preserve.**

| Parameter | Value | Source |
|---|---|---|
| Playfield | 768 × 480 units, aspect 16:10 | `dimensions.js` |
| Guy hit box | 26 × 48 | `guy.js` |
| Goal hit box | 22 × 20 | `goal.js` |
| Walk speed | 6 px/frame = 360 px/s, no acceleration or deceleration (instant start and stop) | code; measured 360 px in 1 s |
| Jump impulse | 20 px/frame upward (`scale(1200)`) | code |
| Gravity | +2 px/frame per frame (`scale(120)`) = 7200 px/s² | code |
| Terminal fall speed | 10 px/frame = 600 px/s | code; measured |
| Full jump (key held ≥ 2 frames) | apex **130 px**, 27 frames (450 ms) airborne back to the same floor | measured |
| Jump trace (y, from 300) | 300, 280, 260, 242, 226, 212, 200, 190, 182, 176, 172, 170, 170, 172, 176, 182, 190, 200, 210, 220, 230, 240, 250, 260, 270, 280, 290, 300 | measured |
| Tap jump (key held 1 frame) | apex 20 px | measured |
| Fall of 422 px | 767 ms | measured |
| Auto-repeat | holding jump re-jumps on landing | code; measured |
| Jump sound | starts on the take-off frame and again the next frame | code |
| Death | instant on overlap with a bar or spike of the current layer, or leaving the bottom of the screen | code; measured |
| Death pause | 700 ms (≈717 ms at 60 fps: 43 frames), then respawn at the level's start position | measured |
| Layer after death | unchanged (not reset) | code |
| Death counter | +1 per death, never reset during a session | code; measured |
| Goal | touching the star: 1000 ms `finish` wipe, next level, 1000 ms more, control resumes | code; measured 1000–1017 ms |
| Level start | layer forced to light (`on`) | code |
| Layer toggle | instant; bars and spikes of the inactive layer neither block nor kill | measured: walk through a dark wall in light, blocked at x = 174 by it in dark |
| Toggle inside a bar | death | measured |
| Screen edges | left, right and top block; bottom kills | code |
| Camera | none: each level is one fixed screen | code |
| Checkpoints | none: respawn at the level start | code |
| Level completion | overlap with the goal; nothing else (no collectibles) | code |
| End of game | after level 25: congratulations screen and winning song; Enter returns to the title | code; measured with a one-level set |
| Animations | walk 0.2 s feet / 0.4 s head; goal pulse 2 s; death burst 0.8 s cycle; wipe 0.5 s | `styles.css` |

## Frame-rate dependence (original defect, measured)

Because every per-second constant is rounded to whole pixels per frame,
and gravity is added once per frame, the game plays differently on
displays that are not 60 Hz:

| fps | Walk px/s | Jump apex px | Airborne ms | Tap jump px | Max fall px/frame |
|---|---|---|---|---|---|
| 30 | 360 | 260 | 900 | 40 | 20 |
| 50 | 350 | 180 | 640 | 24 | 12 |
| **60** | **360** | **130** | **450** | **20** | **10** |
| 75 | 375 | 88 | 307 | 16 | 8 |
| 90 | 360 | 104 | 367 | 13 | 7 |
| 120 | 360 | 65 | 225 | 10 | 5 |
| 144 | 415 | 44 | 160 | 8 | 4 |
| 165 | 330 | 35 | 121 | 7 | 4 |
| 240 | 320 | erratic (36 then 165 on the next hop) | | 5 | 3 |

At 120 Hz and above the guy cannot jump over his own height (48 px), so
most levels become impossible; at 240 Hz gravity rounds to 0 or 1 depending
on float noise in the frame time. 90, 120 and 144 Hz screens are common on
current phones and laptops. A faithful restoration must run the original
simulation at exactly 60 steps per second whatever the display rate (see
`RESTORATION-ROADMAP.md`, M1). This is documented as an intentional
correction that restores the designed 60 Hz behaviour, not a rebalance.

## Difficulty progression

From the level data (`LEVEL-INVENTORY.md`): levels 1–4 teach walking,
jumping and the toggle on flat ground; 5–14 combine toggling with
platforming, mid-air toggles and tight gaps, with two randomised levels; 15
onwards add spikes (first spikes on level 15) including spikes that exist
only in one layer; 24 and 25 are made of spikes only. Expert feedback on the
entry page calls the late levels hard, and one reviewer singles out the
"jumping-then-switching" levels.

## What is not covered yet

- Completability of every level (needs a solver or a human run; M2).
- Audio timing (only the AudioContext state was probed).
- Real gamepads, touch devices, other browsers (see
  `BROWSER-COMPATIBILITY.md`).
