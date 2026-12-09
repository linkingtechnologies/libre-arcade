# ONOFF: gameplay parity test plan

Plan for M1–M5. Nothing here is implemented as a restoration test yet; the
M0 tools in `tools/m0/` already prove the method works on the original.

Status: the M1 and M2 rows are implemented (2026-12-08), and so are the M3
rows (keyboard/touch/gamepad, gamepad hot-plug, mobile viewport; audio
without the manual listening check); see
[`../m1/M1-REPORT.md`](../m1/M1-REPORT.md), [`../m2/M2-REPORT.md`](../m2/M2-REPORT.md) and [`../m3/M3-REPORT.md`](../m3/M3-REPORT.md),
which also list where the suites differ from this plan.

## Oracle and method

- **Oracle**: the competition build `reference/onoff/competition-release/game.zip`
  (extracted to a temporary folder at test time, never edited), backed by
  the readable sources at `cb1e2e4`, proven equivalent.
- **Driver**: headless Chrome over the DevTools protocol with Node's built-in
  `WebSocket`, as `tools/m0/harness.mjs`. Playwright, which the brief
  suggests, would do the same job but adds a large dev dependency and its own
  browser downloads; the collection's other games use plain CDP with the
  installed Chrome, and M0 shows it is enough. Recommendation: stay with CDP
  (decision D7).
- **Determinism**: virtual clock (`requestAnimationFrame` and
  `performance.now` replaced before page scripts), seeded `Math.random`,
  inputs as `keydown`/`keyup` on exact frames, state read from the DOM. Two
  runs of the same script give the same trace, so comparisons are exact.
- **Replay format**: `{ fps, seed, frames, actions: [[frame, [[type, key]...]]...] }`,
  stored as JSON fixtures with their expected trace hash.

## Acceptance criteria

| Area | Test | Criterion |
|---|---|---|
| Engine files | SHA-256 of every original file served by the restoration | equal to `reference/onoff/SHA256SUMS` (except any file the owner allows to change, listed by name) |
| Level data | hash of `src/levels.js`, data hashes of the 22 fixed levels | equal to `LEVEL-INVENTORY.csv` |
| Movement and jump at 60 Hz | `measure-physics` scenarios on restoration vs oracle at 60 fps | every value identical (walk 360 px/s, apex 130 px, airtime 27 frames, tap 20 px, terminal 10 px/frame, death 700 ms, finish 1000 ms) |
| Jump trajectory | per-frame y of a held jump | identical list, 0 px tolerance |
| Collision | replay suites on all 25 levels (≥ 3 input seeds, ≥ 900 frames each) | per-frame state identical to the oracle at 60 fps |
| Layer switching | toggle in free space, inside a bar, in mid-air; layer after death | identical states; respawn keeps the layer |
| Death and respawn | spike, bar, fall out; counter | identical frame of death, hidden time, respawn position, counter |
| Every original level | the replay suite, plus one scripted completion per level (recorded once by a solver or a human run on the oracle) | the completion replays reach the goal on the restoration exactly as on the oracle |
| Random levels | seeds 1–50 for levels 12, 14, 17 | identical generated data; completability reported, not required (it is not guaranteed in the original) |
| Frame-rate independence | restoration at 30, 50, 60, 75, 90, 120, 144, 165, 240 Hz display rates vs oracle at 60 fps | identical per-step states at every display rate (the shim must deliver whole 1/60-s steps); wall-clock pace within ±1 step per second |
| Long frames | a 5-s gap (hidden tab) | no teleport or death caused by the gap (documented deviation from the original, see roadmap D1) |
| Audio | count and order of `Sequence.play` calls per event (jump twice, toggle, goal, death, music start, win) through an `AudioContext` wrapper | same calls on the same frames; music audible after the first gesture on Chrome, Firefox, Safari/iOS (manual check, recorded) |
| Editor | create bar/spike, move, resize, toggle, remove, export (G and C), import | export JSON byte-identical to the oracle for the same operations (except the removal bug if D3 fixes it: then the fixed behaviour has its own expected output) |
| Serialisation round trip | for each of the 22 fixed levels: load in the editor, export, load via `?level=`, export | the second export equals the first; play trace equals playing the original data |
| Old links | `?level=` URLs made by the original | load and play identically |
| Keyboard / touch / gamepad | the same replay driven by keys, by the touch buttons' synthetic events, by a simulated pad | identical traces |
| Gamepad hot-plug | pad appearing after load | works (deviation from the original, D4) |
| Persistence | complete a level, reload | progress restored as specified in M4; nothing stored when the feature is off. **Decided D11: no persistence; nothing is stored** (M4) |
| Mobile viewport | 390 × 844 at 2×, portrait and landscape | game uses the 16:10 area without distortion; touch buttons do not cover play; no scroll or zoom on touch (checked with CDP touch events) |
| Offline | serve `game/` from a clean folder with network disabled | no failed request, no console error. **Done in M5** (outside requests refused, `test/release.test.mjs`) |
| Clean deployment | copy the built `game/` into an empty folder, serve, run the smoke suite | passes. **Done in M5** (`test/release.test.mjs`) |
| Console and network | every suite | no console error; no request outside the game's own origin except the analytics beacon if D8 keeps it |

## Suites to build (from the M0 tools)

1. `test/reference.test.mjs`: hashes of the vendored original.
2. `test/physics.test.mjs`: the M0 physics scenarios, oracle vs restoration.
3. `test/replay.test.mjs`: 25 levels × seeds, frame-exact.
4. `test/levels.test.mjs`: level hashes and random-level generation.
5. `test/editor.test.mjs`: operations and round trips.
6. `test/framerate.test.mjs`: the fixed-step shim at many display rates.
7. `test/shell.test.mjs`: language switch, help, touch controls, viewport.

All run with `node --test` and the installed Chrome, as the siblings do.
