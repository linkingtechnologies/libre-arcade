# ONOFF (js13kGames 2018): M0 archaeological report

Scope: recovery, licensing and restoration audit only. No restoration code,
no change to any original file, nothing committed or published.
Date: 2026-12-08.

## Summary

ONOFF is a one-screen puzzle platformer by Daniel Marino and Brad Dunbar,
made for js13kGames 2018 (theme "Offline"), ranked 6th overall on the
competition site. You walk, jump and switch between a light and a dark
layer; only the current layer's platforms and spikes exist. 25 levels, a
custom SVG engine, music and sound through TinyMusic, gamepad support, a
level editor and shareable level links, all in 12,340 bytes.

What M0 established:

1. **The readable sources are the submitted game.** Rebuilding commit
   `43db207` (2018-09-12, the last code commit, before the deadline) with
   the 2018 toolchain from the committed lockfile reproduces the competition
   zip byte for byte. Later commits touch only the README, `refs/` and the
   2021 `LICENSE`. The baseline is `cb1e2e4` (= `43db207` + licence + docs).
2. **Licensing is clean.** MIT by both authors (2021 notice; Dunbar's 2018
   `package.json` said ISC, also compatible). The only third-party code is
   TinyMusic 1.0.0, MIT by Kevin Ennis, verified identical to upstream except
   for the module wrapper; its notice is missing from ONOFF's copy and must
   be added. No external runtime resource.
3. **The original engine can be kept unchanged.** Every modern need
   (touch, gamepad hot-plug, audio unlock, language, frame-rate fix) can be
   met around it; only the optional editor bug fix touches an original file.
4. **One serious modern defect**: physics depend on the display refresh
   rate. At 60 Hz the jump is 130 px; at 120 Hz 65 px, at 144 Hz 44 px (less
   than the guy's height), erratic at 240 Hz. The restoration must run the
   unmodified engine at a fixed 60 steps per second.
5. **25 levels confirmed**, three of them (12, 14, 17) generated with
   `Math.random` at page load. All preserved as they are, by loading the
   original `levels.js`.
6. **The editor works as a static page** (sharing is a URL), with one real
   bug: shift-click removal keeps the removed item in the export and drops
   the others.

## Evidence produced

- `reference/onoff/`: source tree (byte-exact, blob-checked), full history
  bundle, competition zip, hosted copy, js13k metadata, API snapshots, git
  logs, TinyMusic upstream, `SHA256SUMS` (55 files, all verified).
- `evidence/m0/`: rebuild log, physics at 9 frame rates, cross-build replays
  at 60 and 144 fps on all 25 levels, feature probes of the three builds,
  death-loop check, screenshots and request list.
- `tools/m0/`: the dependency-free CDP harness and the scripts that produced
  the evidence (GPL-3.0-or-later, dev tooling only).

Commands to reproduce (from `onoff/`, with the zip extracted to `<zip>`):

```
node tools/m0/measure-physics.mjs <zip>/onoff index.html
node tools/m0/replay-levels.mjs 60 1 source=reference/onoff/original-source/js13k-2018-cb1e2e4 zip=<zip>/onoff "hosted=reference/onoff/hosted-copy::play.js13kgames.com-onoff-index.html"
node tools/m0/probe-features.mjs <zip>/onoff
node tools/m0/screenshots.mjs <zip>/onoff evidence/m0/screenshots-zip
node tools/m0/level-inventory.mjs
```

## Deliverables

| Requested | Here |
|---|---|
| M0-ARCHAEOLOGICAL-REPORT.md | this file |
| HISTORICAL-TIMELINE.md | `docs/m0/HISTORICAL-TIMELINE.md` |
| SOURCE-PROVENANCE.md | `docs/m0/SOURCE-PROVENANCE.md` |
| LICENSE-AUDIT.md | `docs/m0/LICENSE-AUDIT.md` |
| THIRD-PARTY-NOTICES.md | `docs/m0/THIRD-PARTY-NOTICES.md` |
| TECHNICAL-ARCHITECTURE.md | `docs/m0/TECHNICAL-ARCHITECTURE.md` |
| GAMEPLAY-SPECIFICATION.md | `docs/m0/GAMEPLAY-SPECIFICATION.md` |
| LEVEL-INVENTORY.md | `docs/m0/LEVEL-INVENTORY.md` + `LEVEL-INVENTORY.csv` |
| LEVEL-EDITOR-AUDIT.md | `docs/m0/LEVEL-EDITOR-AUDIT.md` |
| BROWSER-COMPATIBILITY.md | `docs/m0/BROWSER-COMPATIBILITY.md` |
| PARITY-TEST-PLAN.md | `docs/m0/PARITY-TEST-PLAN.md` |
| RESTORATION-ROADMAP.md | `docs/m0/RESTORATION-ROADMAP.md` |

Adaptations to the collection: the brief's `docs/onoff/` became
`onoff/docs/m0/` (every game is a self-contained folder, as
`asylum/docs/m0/`); `reference/onoff/` gained `hosted-copy/`.

## Final assessment

| Dimension | Score /10 | Justification |
|---|---|---|
| Historical significance | 7 | 6th overall at js13kGames 2018, highlighted by GitHub's 2018 js13k post, 210 stars; a well-documented jam game with a public post-mortem, not a landmark. |
| Source completeness | 10 | Complete history, readable sources, competition zip reproduced byte for byte, design files, music recording. |
| GPLv3 compatibility | 9 | MIT (authors) + MIT (TinyMusic). Only gap: no explicit record of Dunbar's agreement to the 2021 notice, covered by his own ISC declaration. |
| Asset licensing confidence | 8 | All assets are in the licensed repository and authored for the game; the star outline's shape origin is unidentified (low risk); SFX inspired by, not copied from, OpenGameArt. |
| Gameplay quality | 8 | Tight single-mechanic design with a real difficulty curve; experts praised it; hard late levels. |
| Restoration feasibility | 9 | Plain static files, no build, no service; behaviour fully measurable with the M0 harness. |
| Engine preservation feasibility | 9 | Engine, levels and audio served unchanged; one shim script added to a copy of the HTML page; optional two-character editor fix. |
| Level editor preservation | 8 | Complete and static-friendly; one export bug; mouse and keyboard only. |
| Mobile suitability | 5 | No touch input, precise platforming with four simultaneous controls, broken on high-refresh phones until the 60 Hz fix; all solvable outside the engine, but play on a phone will stay harder than on a keyboard. |
| Libre Arcade relevance | 8 | Fills a gap (no precision platformer of this kind yet), fits the js13k restoration line (Reversed), small and well-licensed. |

## Decision: **GO**

No legal or technical blocker. Owner decisions taken on 2026-12-08: D1
fixed 60 Hz step; D2 entry point `onoff/public/index.html`; D5 new code
under `GPL-3.0-or-later`; D8 keep the GoatCounter snippet (shell only); D10
keep `reference/onoff/`. No pre-M1 decision is left open. D3, D4, D9, D11,
D12 can wait for their milestones. See `RESTORATION-ROADMAP.md`.

## Remaining uncertainties

- Dunbar's explicit consent to the 2021 MIT notice (compatible either way).
- Origin of the goal star's path data.
- Meaning of "6 / 150" on the entry page (the site's denominator is not
  labelled; 273 entries in total). `js13k-candidates.md` says 6/273.
- Exact archival date: consistent with 2026-10-28, not recorded as such by
  GitHub.
- Completability of every roll of the three random levels.
- Behaviour on Firefox, Safari, iOS, Android, real gamepads, real
  high-refresh displays, low-powered devices: not tested (no such
  environment here); compatibility statements for them are assessments.
- Audio was probed for context state, not listened to.
- No historical gameplay video found (search not exhaustive).
