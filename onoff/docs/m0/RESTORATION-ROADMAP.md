# ONOFF: restoration roadmap

Nothing in this file is implemented. It turns the M0 findings and the
Libre Arcade standards into milestones, and lists the decisions only the
owner can take.

## Category and structure

ONOFF is a JavaScript original that runs unbuilt from its readable sources,
so under `AGENTS.md` it is a **Restored** game, like `reversed/` and
`hextris/`: the original files are vendored and served, not re-implemented.
No port map. Proposed layout, following `reversed/`:

```
onoff/
  public/
    index.html          shell: toolbar (Game, Help, IT/EN), touch controls, iframe → game.html
    game.html           copy of the original index.html + ONE added <script> (the fixed-step shim), documented
    original/           the original game files at cb1e2e4, byte for byte (index.html, index.js,
                        styles.css, src/*, editor.html, editor.js, LICENSE)
    src/                shell code (GPL-3.0): i18n, menu, touch, fixed-step shim, gamepad and audio helpers
    LICENSE             original MIT (Marino, Dunbar)
    LICENSE-TinyMusic-MIT.txt
    CREDITS.md
  specs/design.md       every change and why (the Restored-game convention)
  specs/upstream.sha256 SHA-256 of every vendored original file
  test/                 node --test suites (PARITY-TEST-PLAN.md)
  scripts/serve.mjs, scripts/build.mjs, package.json (dev/build/start/test/lint/check), eslint config
  README.md (with "Play here"), STORY.md, CHANGELOG.md, LICENSE (GPL-3.0 for new code), PROVENANCE.md,
  THIRD_PARTY_NOTICES.md
  docs/m0/ … docs/m5/, evidence/, tools/m0/, reference/onoff/ (see D10)
```

The engine modules, `levels.js`, `sound.js` and `tinymusic.js` are not
edited. Why a frame and a derived `game.html`: the original sizes itself to
the window (as Reversed does), and the fixed-step shim must run before the
game's module script, which only an extra `<script>` in the game page can
guarantee. Keeping `original/index.html` byte-identical next to it keeps the
evidence intact.

## Decisions for the owner

| # | Decision | Recommendation |
|---|---|---|
| D1 | **Fixed 60 Hz step.** The original's physics change with the display rate (jump 130 px at 60 Hz, 44 px at 144 Hz). Run the unmodified engine at exactly 60 steps per second on every display, through the rAF/`performance.now` shim; clamp long gaps (hidden tab) to a few steps. | **Decided by the owner, 2026-12-08: yes.** It restores the designed behaviour; documented as a correction, not a rebalance. |
| D2 | **Entry point.** The brief asks for `public/onoff/index.html`; `AGENTS.md` forbids `public/<name>/index.html` ("directly at the root of public/ … don't reintroduce it"). | **Decided by the owner, 2026-12-08: `onoff/public/index.html`**, like the other games (the collection's card links there). |
| D3 | **Editor defects**: shift-click removal (`===` for `!==`, two places), standalone page's G and help text, undocumented C. Not part of play, but they break the editor's purpose. | **Decided by the owner, 2026-12-09: derived copy.** `original/src/editor.js` stays byte-exact (hashed; the oracle runs it); `game.html` loads `src/editor-fixed.js` in its place through an import map, with the removal fixed, its imports moved and one line registering the editor for export and import. The standalone page stays as published; C and the other commands are documented in the shell. **Implemented in M4** (`../m4/M4-REPORT.md`). |
| D4 | **Gamepad**: polling dies if no pad at load; menus are keyboard-only. | **Decided by the owner, 2026-12-08: yes**, stand-in pad and pad buttons for the menus. **Implemented in M3** (`public/src/pad.js`; `../m3/M3-REPORT.md`). |
| D5 | **Licence identifier** for new code: the brief says "GPL-3.0"; the collection's own files use `GPL-3.0-or-later`. | **Decided by the owner, 2026-12-08: `GPL-3.0-or-later`**, as the rest of the collection. |
| D6 | **Offline ZIP and `file://`**: the ES modules do not load from `file://`. The collection forbids bundling `public/`. | Ship `game/` for static hosting (with `scripts/serve.mjs`), as the other games do; do not bundle. A ZIP was built in M5 and removed at the owner's request. |
| D7 | **Test driver**: Playwright (brief) or plain CDP with installed Chrome (collection practice, M0 tools). | CDP. |
| D8 | **Analytics**: `AGENTS.md` requires the GoatCounter snippet in every game; the brief says no telemetry or analytics. | **Decided by the owner, 2026-12-08: keep the GoatCounter snippet** (per `AGENTS.md`), in the shell only, never in `original/`; the brief's no-telemetry rule yields on this point. |
| D9 | **Italian in game**: in-game words (START GAME, CONTROLS, EDITOR, JUMP, TOGGLE, PRESS ESC TO GO BACK TO MENU…) are SVG paths of the custom typeface, not text. | **Decided by the owner, 2026-12-08: keep the original English SVG art**; the shell (menus, instructions, credits, editor help, touch labels) is in Italian and English. Drawing Italian words in the ONOFF typeface would be new art. |
| D10 | **`reference/` in a Restored game**: `AGENTS.md` says restored games have none, but M0 needed a frozen evidence store (zip, history bundle, hosted copy, API snapshots). | **Decided by the owner, 2026-12-08: keep `reference/onoff/`** as the frozen evidence store (it does not duplicate the served code's role); `specs/design.md` will say why. |
| D11 | **Progress persistence**: the original has none. Saving the reached level (and a "continue" entry) is a new feature. | **Decided by the owner, 2026-12-09: none.** No `localStorage`, no progress and no own-level saving; levels are kept as files or links (M4). |
| D12 | **Touch layout**: left, right, jump, toggle must work together (multi-touch). | **Decided by the owner, 2026-12-08: buttons that change role**: two bottom-left (left/right), two bottom-right (toggle, jump), outside the 16:10 game area when the screen allows, translucent overlay otherwise; on the menu screens they become ▲ ▼ Esc OK. **Implemented in M3** (`public/src/touch.js`). |
| D13 | **Unwinnable random draws** (found in M2): levels 14 and 17 are unwinnable in 3.75 % and 1.25 % of draws, about 5 % of games; the original has no way past a level but a restart, which redraws to level 1. | **Decided by the owner, 2026-12-08: option C, exclude unwinnable draws without touching the original files.** A Libre Arcade script in `game.html`, loaded before the game, replaces `Math.random` (used only by `levels.js`) with mulberry32 seeded from a list of seeds verified offline: all three random levels winnable from every starting `vy`. A documented deviation (the distribution of levels differs from 2018), not a correction like D1. **Implemented 2026-12-08** (`public/src/draws.js`, 256 seeds; `../m2/M2-REPORT.md`, "D13 implemented"). |

## M1: faithful standalone baseline

- **Status**: done 2026-12-08, acceptance met; see
  [`../m1/M1-REPORT.md`](../m1/M1-REPORT.md).
- **Scope**: vendor the original files into `public/original/` (byte-exact,
  hashed), add `game.html` with the 60 Hz fixed-step shim, the minimal shell
  (toolbar with New game, Help, Credits, IT/EN), favicon, GoatCounter per
  D8, `package.json` scripts, `.gitignore`, `.gitattributes`, README with
  "Play here", PROVENANCE, THIRD_PARTY_NOTICES (incl. TinyMusic notice).
- **Depends on**: D1, D2, D5, D8, D10.
- **Risks**: the shim must not change behaviour at 60 Hz; audio unlock on
  Safari.
- **Deliverables**: playable `onoff/public/index.html`; `specs/design.md`;
  `test/reference.test.mjs`, `test/physics.test.mjs`.
- **Acceptance**: original files hash-identical; physics scenarios identical
  to the oracle at 60 fps and, through the shim, at 30–240 Hz display
  rates; no console errors; keyboard play of level 1–3 verified.

## M2: gameplay and level parity

- **Status**: done 2026-12-08, acceptance met; see
  [`../m2/M2-REPORT.md`](../m2/M2-REPORT.md). Found: random levels 14 and
  17 are sometimes unwinnable in the original (about 5 % of games); D13
  decided (option C) and implemented the same day.
- **Scope**: replay suites on all 25 levels, completion replays for each
  level (from a solver or a recorded human run on the oracle), random-level
  generation and completability over seeds, death/advance timing, audio
  call order.
- **Depends on**: M1.
- **Risks**: some random rolls may be unwinnable in the original (report,
  do not "fix").
- **Deliverables**: `test/replay.test.mjs`, `test/levels.test.mjs`,
  completion fixtures, `docs/m2/` report.
- **Acceptance**: every trace identical to the oracle; every level's
  completion replay reaches the goal on the restoration.

## M3: responsive UI, localisation, mobile controls

- **Status**: done, acceptance met; see
  [`../m3/M3-REPORT.md`](../m3/M3-REPORT.md). D4, D9 and D12 decided by
  the owner (2026-12-08).
- **Scope**: IT/EN shell text (instructions, controls, credits, editor
  help), touch controls (D12) emitting the game's own key events,
  gamepad stand-in and pad menu navigation (D4), audio unlock, no scroll or
  zoom on touch, portrait/landscape layout keeping 16:10, focus handling for
  the iframe.
- **Depends on**: M1; D4, D9, D12.
- **Risks**: iOS audio; multi-touch in the frame; the original intercepts
  only some keys.
- **Deliverables**: `public/src/` shell modules, `test/shell.test.mjs`,
  phone screenshots.
- **Acceptance**: the same replay driven by keys, touch and simulated pad
  gives identical traces; no distortion at 390 × 844 and 1280 × 800; all
  interface text in both languages.

## M4: level editor and persistence

- **Scope**: editor fix per D3; documentation of all editor commands in
  both languages; file export/import of levels in the original JSON;
  visible share link; optional `localStorage` (D11).
- **Depends on**: M1; D3, D11.
- **Status**: done 2026-12-09, see [`../m4/M4-REPORT.md`](../m4/M4-REPORT.md).
  D3 (derived copy), D11 (none) and touch editing (added) decided by the
  owner. `localStorage` was not done, by D11.
- **Risks**: touch editing is out of the original's reach (mouse only);
  keep it a desktop feature unless authorised.
- **Deliverables**: `test/editor.test.mjs`; `docs/m4/`.
- **Acceptance**: export identical to the oracle for the same operations
  (removal per D3); round trips stable; original `?level=` links play
  identically.

## M5: regression testing and production release

- **Status**: done 2026-12-09, see [`../m5/M5-REPORT.md`](../m5/M5-REPORT.md).
  Chrome and Edge only (no Firefox or Safari here); root card, README rows
  and `STORY.md` added.
- **Scope**: full `npm run check`, browsers available at the time (record
  which), clean-folder deployment of the built `game/`, offline run, root
  `index.html` card, root README entry, `STORY.md`, screenshots.
- **Depends on**: M1–M4.
- **Risks**: untested platforms (state them).
- **Deliverables**: catalogue entry, final report (a production ZIP was built, then removed at the owner's request).
- **Acceptance**: every suite green; no failed request; deployment from an
  empty folder works; the catalogue updated only now.

## Constraints carried into every milestone

New code GPL-3.0, original files keep MIT and their notices, nothing in
`reference/` edited; HTML/CSS/vanilla JS, no framework, no CDN, no backend;
relative paths for GitHub Pages; English identifiers and comments; IT/EN
interface; original title, art, music, levels, speed and difficulty kept;
original bugs kept unless they stop normal use (each deviation documented);
no milestone, restoration detail or lab branding inside the game page;
work only in `onoff/` (shared files only in M5); no commit, push or publish
without the owner.
