# Libre Arcade — Agent Guidelines

Collection-wide conventions. Each game's own `AGENTS.md` (where present, e.g.
`briscola/AGENTS.md`) governs that game's internals; this file governs
everything that should stay consistent *across* games. Read
[`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md) for the philosophy
behind these rules, not just the rules themselves, and
[`MANIFESTO.md`](MANIFESTO.md) for the short list of principles.

## Every game is a fully independent folder

- Its own `package.json`, `node_modules`, tests, licensing files. No shared
  runtime, no shared `node_modules`, no game importing another game's code.
- No framework or hosting-platform lock-in: plain HTML/CSS/JS, servable by
  any static web server. Don't reach for a bundler, a framework, or a
  platform-specific deploy mechanism "just because" — if a game doesn't need
  one to run, it shouldn't gain one.

## The `public/` → `game/` contract (do not deviate)

- `public/index.html` is the game itself, **directly at the root of
  `public/`** — never `public/<name>/index.html` with a redirect stub at
  `public/index.html`. One file, no indirection, regardless of what the
  game's own folder or brand is called. (Klondike and Netris both violated
  this at first — Klondike inherited the nesting from an old Next.js setup,
  Netris copied Klondike without needing to — and were flattened later at
  real cost. Don't reintroduce it for a new game.)
- `npm run build` copies `public/` to `game/` verbatim — no bundling, no
  transformation. `game/` is gitignored: a throwaway export for deploying
  *this one game alone* somewhere else, stripped of `reference/`/`specs/`/
  `test/`. Never hand-edit it, and never assume it exists — it's a build
  artifact, not part of the committed tree.
- `public/` is what's actually committed and immediately playable with zero
  build step — that's why the collection's own root `index.html` links to
  `<game>/public/index.html`, not `<game>/game/index.html`. A zero-build
  static host (GitHub Pages included) serves the repo as committed; if the
  arcade page linked to `game/`, every link would 404 until someone ran
  `npm run build` in every single game folder first.
- Every game's `package.json` exposes the same script names, doing the same
  things, so muscle memory carries over between games:
  - `dev` — serve `public/` directly (live editing, no build step)
  - `build` — package `public/` into `game/`
  - `start` — `build` then serve `game/` (previews exactly what ships)
  - `test` — `node --test`
  - `lint` — `eslint .`
  - `check` — `lint && test` (and `&& certify` where a certification step exists)
- A ready-made `scripts/serve.mjs` (dependency-free `node:http` static
  server) already exists in every game folder — copy it for a new one
  rather than writing another.
- Every game's own `.gitignore` (and the root one) excludes `.claude/` —
  Claude Code's local session/runtime metadata, never meant to be published.
  Copy an existing game's `.gitignore` for a new one rather than starting
  from a bare one; a root-level `.claude/` was once missed this way.

## Three ways a game ends up here — know which one you're building

1. **Ported**: re-implemented in JavaScript from a non-JS original (or a JS
   original too stale/coupled to port as-is). Needs: `reference/<name>/`
   (frozen, untouched upstream snapshot), `specs/port-map.md`
   (function-by-function mapping), `PROVENANCE.md`, `THIRD_PARTY_NOTICES.md`,
   `SOFTWARE_ARCHAEOLOGY.md` (this game's own recovery story, linking back
   to the root one). See `klondike/`, `briscola/`, `grugnettos-falling-blocks/`.
2. **Restored**: the original JS/HTML/CSS itself, vendored and cleaned for
   safe embedding (telemetry/ads stripped, vulnerable deps bumped) but
   otherwise untouched. No `reference/` — `public/` already *is* the
   original code. Needs: `specs/design.md` (every change and why),
   `public/CREDITS.md` (authorship, license). See `hextris/`,
   `html5-breakout/`, `html5-snake/`, `html5-space-invaders/`,
   `react-simple-snake/`.
3. **Built here**: original work for this collection, not a restoration. No
   `reference/`, no port-map. See `grugnetto-go/`.

Don't blend these. A restored game that needed one small fix documents that
fix in `specs/design.md`; it doesn't grow a `reference/` folder to look more
like a port.

## Choosing a game

- Propose only truly abandoned games: no author remake, no maintained fork or
  successor and, for a game to be ported, no existing browser version. Check
  all of these before recommending a candidate, not only the date of the last
  release. An exception is the maintainer's call.
- Look for a browser version on GitHub, on the web and on itch.io, and search
  itch.io directly (`https://itch.io/search?q=<name>`): a web search does not
  show everything there.

## Bringing in a supplied port

- When a restoration package already has a JavaScript port, that port is what is
  being restored: verify it, don't rewrite it. Copy it into `public/` byte for
  byte, compare it with the original, and change only what the comparison or the
  rules of this collection require.
- Record each changed file: the SHA-256 of the supplied version and why it
  changed. Keep the package's own documents unmodified.
- Ask the maintainer before rewriting any of it.

## Looking like the original

- When the original had a title screen or opening panel, the port shows it at
  start, with the original lettering or art, and the cover draws on it. Look
  through the original's image resources and startup code before designing a
  start page or a cover.
- Keep the original's art and sound wherever the licence allows. Check the
  licence first.

## Licensing discipline

- `LICENSE` at each game's root carries the **full license text**, not a
  truncated version pointing elsewhere — copy it from another game's
  `LICENSE`/`LICENSES/` folder that already has the right one verified,
  don't paraphrase or shorten it.
- **Never assume a copyleft license's "or later" permission** — verify it in
  the actual upstream source (a header comment, `COPYING`'s own text) or in
  an authoritative secondary source (a Debian `debian/copyright` naming the
  exact clause), and say in `PROVENANCE.md` which kind of evidence you have.
  A plain `GPL-2.0`-titled `COPYING` file without an explicit "or later"
  statement means the port stays `GPL-2.0-only` — it does not become
  `GPL-3.0` by assumption. (Netris's own `sr.c`/`engine.js` port went through
  exactly this check before being declared `GPL-2.0-or-later`.)
- **Never assume a project is abandoned from a downstream packager's update
  cadence.** Debian (or any distro) can stop repackaging a project for
  reasons that have nothing to do with upstream activity. Check the actual
  upstream release history (the project's own site, its real VCS/file
  host) before writing "abandoned since <year>" anywhere. Getting this wrong
  once already cost a full restoration attempt in this collection (LTris:
  assumed dead from 2013 Debian packaging, actually continuously developed
  through 2025).
- Never use a trademarked game's name ("Tetris", etc.) as a folder name, a
  page title, or any of our own branding — only as attribution when it's
  literally the historical project's own name (Netris, because that is
  what its author called it). See `SOFTWARE_ARCHAEOLOGY.md` for why this
  matters beyond just trademark risk.

## Verification hierarchy (strongest first)

1. Executable oracle — run the actual original code and diff behavior
   against it (Klondike's `js-solitaire`, BriscoLab's Python/Ruby sources).
2. Hand-computed exact values for anything that's pure arithmetic (an RNG's
   output sequence for a fixed seed) when no compiler/runtime for the
   original language is available.
3. Careful, documented source-level equivalence review — reading the
   original function-by-function and transcribing it, not redesigning it,
   when neither of the above is possible (Netris: no C compiler in this
   environment).

Record which level applies in `specs/port-map.md` or equivalent. Don't imply
oracle-level confidence when the real evidence is level 3.

A state oracle says nothing about drawing. When the original can run, also
compare what the port draws with what the original draws, pixel by pixel, and
its sound calls where possible. Say plainly what is and is not compared
(pictures, sound, timing).

## Root-level files (this collection, not any one game)

- `README.md` — the index: every game, every original source, shared
  conventions, and the "License" section explaining root `LICENSE` (GPL v3,
  covering this collection's own root-level code and every game's own new/
  ported code) versus each game's vendored third-party files, which keep
  their original license and are not relicensed by it.
- `MANIFESTO.md` — the collection's principles in one page, in plain words.
  This file holds the working rules and wins where the two differ.
- `LICENSE` — full GPL v3 text for this collection's own root-level files.
  Not a claim that every file in every game folder is GPL — check that
  game's own `LICENSE`/`THIRD_PARTY_NOTICES.md` for its vendored material.
- `SOFTWARE_ARCHAEOLOGY.md` — the shared philosophy; each game's own
  `SOFTWARE_ARCHAEOLOGY.md` (ported games) tells that game's specific story
  and links back here.
- `index.html` — the arcade landing page, one tile per game, linking to
  `<game>/public/index.html` (or `<game>/index.html` for the ones without a
  `public/` layer, e.g. `briscola/`).
- The plain list of games inside `index.html` (what readers without JavaScript
  see) and `sitemap.xml` are generated from the page's `GAMES` array. After
  adding, renaming, moving or removing a game, or changing its description, run
  `node scripts/static-list.mjs` from the repository root and commit both files.
  Don't edit either by hand.

## "Play here" links (GitHub Pages)

This collection is published at `https://linkingtechnologies.github.io/libre-arcade/`.
The root `README.md` carries a `**[▶ Play here](.../libre-arcade/)**` link
right under the title, pointing at the arcade landing page. Every game's own
`README.md` carries the same line right under its own title, pointing
directly at that game's page (skipping the arcade menu) — reuse the exact
path segment its card in the root `index.html` links to, prefixed with the
Pages base URL. Add this line for every new game before considering it done.
- `package.json` + `scripts/serve.mjs` here are a **local preview
  convenience only** — not a build, not a shared dependency for any game.

## Credit line (ported games)

The last line of a ported game's in-game help says who brought it to the
browser, in every language the game speaks:

- English: "Ported to the browser by Libre Arcade."
- Italian: "Portato nel browser da Libre Arcade."

"Libre Arcade" links to `https://github.com/linkingtechnologies/libre-arcade`
(`target="_blank" rel="noopener"`), and the game's `public/CREDITS.md`, where it
has one, says the same with the same link. It comes on top of the original
authors' credit and of the header link to the arcade, not instead of them. Add
it to every new port before considering it done. If a game's tests forbid
outside addresses, exempt just this link (see `xblackjack/test/page.test.js`).

## The game page

For every new game; older games that differ are not reworked unless the
maintainer asks.

- The page fits the window with no vertical scrollbar, on desktop and phone
  sizes. Measure it, don't assume it.
- Instructions and credits are on a screen of their own (a help dialog), not
  under the game. The page has a visible link to Libre Arcade.
- The page speaks to a player, not to a programmer: no milestone names, no
  technology names in our own titles, no verification claims. How a port was
  verified belongs in its `README.md`, `specs/` and credits documents.
- The game has the usual menu, instructions, credits and an English/Italian
  switch. Game names are not translated.
- It plays with keyboard, mouse and touch. If one of these is missing, the
  game's `README.md` says so.

Header, help dialog and tab title are the same from game to game
(`xawele/public/index.html` is a model):

- Header, in this order: the "Libre Arcade" link on the left, the game's name as
  `<h1>`, then the buttons: EN and IT as two buttons, the current one marked
  (`aria-pressed`), then "Help & credits" ("Aiuto e crediti"). A game may add
  buttons of its own, such as sound. On a phone the header wraps and the name
  stays visible.
- The name sits in the middle of the page, not in the space left between the
  link and the buttons (`grugnettos-falling-blocks/public/style.css`: a grid of `1fr auto 1fr`).
  Where the buttons leave no room for that, the header may keep the name to one
  side. Measure it at desktop and phone widths, and check that nothing overlaps.
- Help dialog: "How to play" ("Come si gioca") as `h2`, then "Controls"
  ("Comandi") and "Credits" ("Crediti") as `h3`. The credits link to the full
  text in `CREDITS.md` ("Full credits and licence", "Crediti completi e
  licenza") and end with the credit line. The button is "Close" ("Chiudi"), and
  the dialog opens scrolled to the top.
- Tab title: the name, then what kind of game it is, as in "Xawele: an awele
  (mancala) game".
- `scripts/serve.mjs` serves `.md` as `text/plain`, so the credits link does not
  download the file in a preview.

## Project language

Everything written into the repository is in English: code, comments, documents
and reports, even when the request is written in another language. A game's
interface may speak more languages.

## Ready to commit

Before calling a new game ready:

- `npm run check` passes.
- The root `README.md` and `index.html` list it, and
  `node scripts/static-list.mjs` has been run.
- `CHANGELOG.md` is reset for the first commit: it records the first release,
  not the development before it.
- Per-milestone notes are merged into one document or removed. Provenance,
  licence and verification records stay.
- Temporary files, downloads and stray builds are gone.

The maintainer commits. Don't commit or push unless asked: finish by proposing
the `git add` lines.

## Analytics (GoatCounter)

Every game's own `public/index.html` (or bare `index.html` for the games
without a `public/` layer) carries the same GoatCounter snippet just before
`</body>`, and so does the root `index.html`:

```html
<script data-goatcounter="https://grugnetto.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
```

Keep `https:` in the script address: the protocol-relative `//gc.zgo.at` form
becomes a network share lookup (`file://gc.zgo.at/...`) when a page is opened
from disk on Windows, which stalls loading for tens of seconds.

This is inlined per-game on purpose, not loaded from one shared file — see
"Every game is a fully independent folder" above. A shared
`<script src="/analytics.js">` would 404 the moment a single game is copied
out and served on its own, which this collection explicitly supports.

If a game declares a `Content-Security-Policy` meta tag, it must allow the
beacon explicitly or the browser silently drops it with no visible error:
- `script-src` needs `https://gc.zgo.at`
- `connect-src` needs `https://grugnetto.goatcounter.com`

A game whose own tests assert "no remote dependencies" or scan for `https://`
in its HTML needs that assertion narrowed to exempt these two domains
specifically (see `donkey-bolonkey/test/production.test.js` for the pattern),
not deleted outright — the point of that test is to catch *other* accidental
remote calls creeping in, not to forbid analytics.

Add the snippet for every new game before considering it done, the same way
"Play here" links are required above.

## Cover art

Every game folder holds its cover: `cover.png` (1000x1000, the master) and
`cover.webp` (540x540, what the arcade page loads and shows as a cartridge
label). Make both before considering a new game done; without them its card
falls back to the screenshot.

- A cover carries the artwork, the game's title and "LIBRE ARCADE", nothing
  else: no authors, licence or year. The template adds the last two, so never
  draw them into the artwork.
- Build the artwork from the game's own graphics. A bare screenshot, with its
  menus and score lines, makes a weak cover: crop it to the playfield, or
  compose a scene from the sprites. If you have to draw something new, keep to
  the game's colours and say that it is new. Don't use material that the game
  itself excludes for licensing reasons.
- A cover stays under the licence of the game's material, like the rest of the
  game's folder.

To make one, after the game is listed in the root `index.html` (the tools read
the game list from there):

1. Add the game to `base` in `covers-tool/specs.cjs`: `bg`, `layers`, and
   `title` only if it differs from the one in the index. The simplest layer is
   a crop of a screenshot: `shot('01-in-play.png', left, top, right, bottom)`,
   as fractions of the picture.
2. For a composed scene, add an override in `covers-tool/scenes.cjs`, or
   generate an SVG in `covers-tool/art.mjs` and use it as the layer.
3. From the repository root:

   ```sh
   node covers-tool/art.mjs
   node covers-tool/build.cjs --png <folder>
   node covers-tool/web.cjs <folder>
   ```

4. Look at `<folder>/cover.png` at full size: check for clipped edges, leftover
   interface text and sprite backgrounds that were not made transparent.

The tools need Node and Microsoft Edge on Windows (the path is set in
`build.cjs` and `web.cjs`) and use Windows fonts, so another system may render
the lettering differently. `art/` and `cover.html` are generated and ignored
by git, which is why `art.mjs` runs first.

## Writing STORY.md (per-game narrative)

`STORY.md` is kept out of git for now (root `.gitignore`), so a checkout does
not have it: no test may require it or read it.

Every game's own `STORY.md` is a short, human-readable piece for someone who
just found the collection, not another archaeology document, but it must
still be grounded in that game's own `README.md`/`PROVENANCE.md`/
`SOFTWARE_ARCHAEOLOGY.md`/`CHANGELOG.md`, never invented. A thin vendored
game gets a shorter, honest post; padding it to match a deep restoration's
length is worse than a short true one.

- Line 1 is a plain `# ` heading with the game's real name, nothing clever
  appended to it. Line 2 is a one-line subtitle on its own, not merged into
  the title with a dash or colon.
- No em dashes, anywhere. If a sentence wants one, split it into two
  sentences, or use a comma, a colon, or parentheses instead: whichever the
  sentence actually calls for.
- Sentence case for every heading, not Title Case.
- No stock rhetorical closers repeated as a formula ("That's the whole
  point," "That's the story," and the like). End a paragraph on a strong
  fact; it doesn't need an editorial tagline stapled to it.
- Don't stack rule-of-three phrases as a crutch ("quick, colorful, and a
  little frantic"). Fine once in a whole piece, tedious as a running tic.
- Cut filler intensifiers ("genuinely," "actually," "honestly," "truly")
  unless the sentence actually needs the emphasis.
- Target well under a ten-minute read (roughly 800 to 1800 words depending
  on how much real material that game has); see any existing `STORY.md` for
  calibration.
