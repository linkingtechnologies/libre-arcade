# ONOFF: M1 report (faithful standalone baseline)

Date: 2026-12-08. Scope: [`../m0/RESTORATION-ROADMAP.md`](../m0/RESTORATION-ROADMAP.md),
"M1". Owner decisions applied: D1 (fixed 60 Hz step), D2
(`onoff/public/index.html`), D5 (GPL-3.0-or-later), D8 (GoatCounter kept),
D10 (`reference/` kept). Nothing was committed, pushed or published, and the
collection's root `index.html`, README and catalogue are untouched (M5).

## Result

**M1 acceptance met.** The playable page is `onoff/public/index.html`. The
authors' files are hash-identical to the snapshot. Through the 60 Hz clock,
the game matches the unmodified original at 60 Hz on simulated displays
from 30 to 240 Hz. There are no console errors, and levels 1 to 3 were
played through in real time in a real Chrome.

| Acceptance criterion (roadmap) | Evidence | Status |
|---|---|---|
| Original files hash-identical | `test/reference.test.mjs`: 23 files against `specs/upstream.sha256`, and that list against `reference/onoff/SHA256SUMS` | met |
| Physics identical to the oracle at 60 fps | `test/fixed-step.test.mjs`, 60 Hz course: every frame identical | met |
| Same through the shim at 30–240 Hz | same file: course at 30, 60, 75, 120, 144, 240 Hz; levels 1, 13, 15, 25 with random keys at 30 and 144 Hz | met |
| No console errors | `test/shell.test.mjs` (exceptions and console errors on the toolbar page and in the frame) and the play-through | met |
| Keyboard play of levels 1–3 | [`../../evidence/m1/play-levels-1-3.txt`](../../evidence/m1/play-levels-1-3.txt): all three cleared, no death | met, see "How levels 1–3 were played" |

## What was built

- `public/original/`: the authors' 23 files, byte for byte (LF blobs,
  pinned in `.gitattributes`).
- `public/game.html`: the original `index.html`, its two paths moved under
  `original/`, and `src/fixed-step.js` loaded first.
- `public/src/fixed-step.js`: the 60 Hz game clock (D1). Design and
  reasoning: [`../../specs/design.md`](../../specs/design.md), "Fixed 60 Hz
  step".
- `public/index.html`, `src/menu.js`, `src/menu.css`, `src/i18n.js`: the
  collection's toolbar (New game, Instructions, Credits, IT/EN), the game in
  a frame, GoatCounter (D8) on this page only. `favicon.svg`.
- `public/CREDITS.md`, `public/LICENSE` (authors' MIT),
  `public/LICENSE-TinyMusic-MIT.txt`, `LICENSE` (GPL v3, full text),
  `PROVENANCE.md`, `THIRD_PARTY_NOTICES.md`, `README.md` with the "Play
  here" line, `CHANGELOG.md`, `specs/design.md`.
- `package.json` with the collection's scripts (`dev`/`start` on port 8097,
  `build`, `test`, `lint`, `check`), `scripts/serve.mjs`,
  `scripts/build.mjs`, `eslint.config.mjs`, `.gitignore`.
- Tests: `test/reference.test.mjs`, `test/fixed-step.test.mjs`,
  `test/shell.test.mjs`, helpers in `test/support/browser.mjs`.
- Tools and evidence: `tools/m1/play-levels-1-3.mjs`,
  `tools/m1/screenshots.mjs`; `evidence/m1/play-levels-1-3.txt`,
  `evidence/m1/screenshots/` (title and help in English; title, credits
  and level 1 in Italian).

## Test results

`npm run check` (ESLint, then `node --test`), run three times in a row on
2026-12-08 after the last change: lint clean, 25 tests, 25 passed, 0 failed
each time (`node --test` also counts `test/support/browser.mjs` as a file,
so it prints 26). Headless Chrome, Windows 11.

- `reference.test.mjs` (7, no browser): vendored hashes; hash list agrees
  with the M0 store; `game.html` rebuilt from the original and compared in
  full; the 25 levels against the M0 inventory; licence texts and SPDX
  headers; nothing remote in the pages but GoatCounter and two credit links,
  nothing remote at all in `game.html`; every interface string in both
  languages.
- `fixed-step.test.mjs` (15): see `specs/design.md`. Every compared display
  frame is identical to the oracle; at most 10 % of frames may be skipped
  (the frames between an input and the next step above 60 Hz). The 5 s
  stall runs exactly 4 steps.
- `shell.test.mjs` (3): game loads in the frame on its title, clock running,
  no errors, no request outside the local server except the blocked
  GoatCounter; the language switch changes the toolbar and dialogs; a key
  pressed on the toolbar page reaches the game, and New game returns to the
  title.

Also run:

- `npm run build`: `game/` identical to `public/` (`diff -rq`), then
  removed.
- **M0 evidence re-checked.** During M1 the M0 harness was found to stack
  its injected script on every navigation in one tab. It now replaces it
  (`setInit` in `tools/m0/harness.mjs`). Re-running
  `measure-physics.mjs` on the competition zip and `replay-levels.mjs` at
  60 fps (seed 1) and 144 fps (seed 2) gave files byte-identical to
  `evidence/m0/physics-zip.json`, `replay-60fps-seed1.json` and
  `replay-144fps-seed2.json`. The M0 conclusions stand.

## How levels 1–3 were played

`tools/m1/play-levels-1-3.mjs` loads `game.html` from the dev server in
headless Chrome with no virtual clock: Chrome's own
`requestAnimationFrame`, the real shim, real time. It presses and holds keys
by watching the guy's position (closed loop):

- level 1: walk, jump at the gap;
- level 2: three toggles to drop through the floors, then walk;
- level 3: jump and toggle in mid-air so the dark block appears.

All three were cleared without a death, and the game clock advanced 1.000
game ms per real ms. These are synthetic key events from a script, not a
person at a keyboard. In the app's browser pane, Enter and D pressed by the
automation tool did reach the game (title → level 1, the guy walked), but
that pane was hidden at the time, so its frame timing was throttled and is
not evidence for anything.

## Deviations from the roadmap

- The roadmap names `test/physics.test.mjs`; the file is
  `test/fixed-step.test.mjs`, because it tests the clock across display
  rates, and the physics course is one part of it.
- `test/shell.test.mjs` was listed for M3. A first version is here because
  M1 adds the toolbar page; M3 extends it (touch, gamepad, phone sizes).
- The instructions already describe the gamepad's limits and the editor's
  keys (including the undocumented C). The behaviours themselves are
  unchanged (D3, D4 remain for M3/M4).

## Problems found and fixed during M1

- The first shim lost steps: the first real frame ran none, and float
  rounding sometimes made 33.333 ms 1.999 steps (297 steps instead of 300
  in 5 s at 30 Hz). Fixed: one step on the first frame, 1 µs tolerance.
- The first comparison rule was wrong. Space toggles in its `keydown`
  handler, between steps, so above 60 Hz a toggle is visible before the
  next step. This is the original's own behaviour, but the oracle records
  only once per step. The test now skips exactly those frames and fails if
  it skips more than 10 %.
- The M0 harness stacked injected scripts across navigations (see above).

## Open points (not M1)

- **Audio.** The original creates its `AudioContext` at load. Chrome resumes
  it on a trusted key press in the game frame, but not on a key forwarded
  from the toolbar page, which is synthetic. Safari and Firefox are
  untested, and audible output was never checked (headless, muted). M3.
- **Gamepad** (D4), **touch** (D12), **phone layouts**, **no scroll or zoom
  on touch**: M3.
- **Editor removal bug** (D3), **progress saving** (D11): M4.
- **Full 25-level parity and completion replays**, the random levels 12,
  14 and 17 over many seeds: M2.
- **Browsers**: only Chrome (headless, on Windows) was used. Edge, Firefox,
  Safari and real phones remain for M5.
- **Below 15 frames per second** the game runs slower than real time,
  because at most 4 steps run per real frame. This is the chosen trade-off
  against fast-forwarding after a hidden tab; the owner may prefer a
  different cap.

## Next

M2 (gameplay and level parity) is not started and waits for the owner's
authorisation.
