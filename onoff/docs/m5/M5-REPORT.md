# ONOFF: M5 report (regression, production release, catalogue)

Date: 2026-12-09. Scope: [`../m0/RESTORATION-ROADMAP.md`](../m0/RESTORATION-ROADMAP.md),
"M5", and the offline and clean-deployment rows of
[`../m0/PARITY-TEST-PLAN.md`](../m0/PARITY-TEST-PLAN.md). Nothing was
committed, pushed or published. No file in `public/original/` changed, and
no game code changed in this milestone.

## Result

**M5 acceptance met**, with the limits listed under "Not tested".

| Acceptance criterion (roadmap) | Evidence | Status |
|---|---|---|
| Every suite green | `npm run check` in Chrome 158.0.8127.108: lint clean, **222 tests passed, 0 failed** (7 min 54 s). The same 222 in Microsoft Edge 158.0.4370.61 (`CHROME` pointed at `msedge.exe`; the user agent of that run reports `Edg/158`): **222 passed, 0 failed** (4 min 57 s). Both runs are after the ZIP was removed; M4's 219 plus the 3 of `test/release.test.mjs` | met |
| No failed request | `test/release.test.mjs`, "nothing failed": over a real-time session on the built game copied into an empty folder (title, level 1, walking, language switch, instructions, editor) no response was 4xx or 5xx, every answered request came from the site's own origin, no console error, no uncaught exception | met |
| Deployment from an empty folder works | `npm run build` gives `game/`, which holds exactly `public/`'s 41 files byte for byte; that copy is put into a new empty folder, served by `scripts/serve.mjs` (nothing installed but Node) and played | met |
| Offline run | in that session every request that leaves the origin is refused (DevTools `Fetch`): the only one attempted is the visit counter's script (`gc.zgo.at/count.js`), the game never needs it | met, with the note below |
| Catalogue updated only now | root `index.html` card, root `README.md` (games table, sources and licences table, list of vendored MIT code); nothing of this was touched in M0 to M4 | met |
| Catalogue entry, final report | the catalogue entries, `STORY.md`, `screenshots/`, this report. The roadmap also named a production ZIP: it was built and tested, then **removed at the owner's request** (see below) | met |

"Offline" here means the site works with nothing but its own files. It was
tested by refusing outside requests while serving on `127.0.0.1`, not with
the network unplugged, and a first visit never used a service worker or a
cache (there is none, and none was added).

## The production ZIP (built, then removed)

A ZIP (the 41 files of `public/`, `serve.mjs`, a note and a checksum list;
44 files, 66,314 bytes, reproducible) was built by `npm run package` and
tested: read back with a separate ZIP reader, unpacked with Windows
PowerShell's `Expand-Archive`, checksums verified, served from an empty
folder and played. At the owner's request (2026-12-09) it and everything
that made it were removed: `scripts/package.mjs`, the `package` script, the
`dist/` ignore line and the mentions in the documents. No other game has
one; `npm run build` and `game/` are what a deployment takes. The test of
deployment from an empty folder was rewritten to start from `game/`.

## What was added

| File | Role |
|---|---|
| `test/release.test.mjs` | 3 tests: `game/` is `public/` byte for byte and nothing else; copied into an empty folder and served, it plays; no failed request, nothing refused but the visit counter, no console error |
| `tools/m5/screenshots.mjs`, `screenshots/` | the four pictures used by the arcade page and README (real time, headless Chrome, 1280 × 800 and 390 × 844) |
| `STORY.md` | the narrative for visitors, from this folder's own records (about 900 words) |
| root `index.html`, `README.md` | catalogue card and rows |
| `CHANGELOG.md`, `README.md`, `specs/design.md` | release notes, design section |

## Found and corrected on the way

- After the report was first written, the editor's "needs a newer browser" message (shown only where import maps are missing) lost its parenthesis "(it uses an import map)", which a player cannot act on, in English and Italian (`public/src/i18n.js`). The full check was run again after that and after the next item: lint clean, 222 passed, 0 failed (6 min 47 s, Chrome).
- Two editor tests failed once each on a loaded machine (fixed waits: 300 ms for the import error dialog, and two DevTools taps that must land within the page's 400 ms double-tap window). The first now waits until the dialog is open; the second repeats an attempt whose taps were delivered more than 300 ms apart and stays strict otherwise. No game code changed for either.

- `docs/m0/HISTORICAL-TIMELINE.md` said the last game commit (20:50 UTC on
  12 September 2018) came "about 16 hours before the deadline". The deadline
  was 13 September 13:00 CEST, 11:00 UTC: it is about 14 hours. Corrected;
  `STORY.md` says "the evening before the deadline" instead of a figure.
- The first run of the release test refused the visit counter's script as
  `http://gc.zgo.at/...`, not `https://`: the snippet is protocol-relative
  and takes the page's scheme. The test now accepts either.

## Not tested

- **Firefox and Safari**: Firefox is not installed here, and no Apple device
  was available. Import-map support (needed for the corrected editor; without
  it the page falls back to the original editor, documented in M4), the
  `<dialog>` element, the Gamepad API and `AudioContext` on iOS are therefore
  untried outside Chromium. The two browsers that ran are both Chromium
  (Chrome and Edge, same major version): the second run guards against
  Chrome-specific habits of the test harness, not against another engine.
- **Real phones, tablets and gamepads**: touch is DevTools touch input in
  headless Chromium; the gamepad is a simulated one.
- **Sound as a person hears it**: the order and timing of the sound calls
  match the original (M2); no one listened.
- **A real web host**: served only by `serve.mjs` on `127.0.0.1`. GitHub
  Pages, with its own headers and a different origin, was not run; paths are
  relative. The card's picture was checked to load from the root page.
- **Slow or lossy networks**: not simulated.
- **The visit counter**: its script is refused in every test, so whether
  GoatCounter counts a visit was not checked (the snippet is the collection's
  standard one).
- **Everything listed under "Not tested" in the M3 and M4 reports** that
  needs a device or another browser (clipboard paths, the operating system's
  file picker, long-press behaviour).

## Open for the owner

- Commit: `git add onoff README.md index.html`, then commit. The tracked
  `README.md` and `index.html` at the root are the only files outside
  `onoff/` that changed.
- The root `js13k-candidates.md` still lists ONOFF as a candidate; the
  other restored games are not marked there either, so it was left alone.
