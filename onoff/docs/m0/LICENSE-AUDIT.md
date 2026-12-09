# ONOFF: licence audit

Question: can ONOFF be restored in a GPL-3.0 collection, keeping the original
code and assets under their own licence, with new restoration code under
GPL-3.0?

**Short answer: yes.** Everything the game needs at run time is either the
authors' own work under the repository's MIT licence or TinyMusic under MIT.
Both are GPL-3.0-compatible permissive licences. One component (the goal
star outline) has an unidentified shape origin; the risk is low and listed
below.

## The repository licence

- **Evidence**: `LICENSE` at `cb1e2e4`, full MIT text, "Copyright (c) 2018
  Daniel Marino and Brad Dunbar". GitHub detects MIT for both the author
  repository and the js13kGames mirror (API snapshots).
- **When**: added 2021-10-08, three years after the jam, by Daniel Marino.
  Until then the only statement was `package.json`'s `"license": "ISC"`,
  written by Brad Dunbar on 2018-08-28 (`npm init` default, but an explicit
  field in a file he committed).
- **Consent of both authors**: the MIT notice names both as copyright holders
  but was committed by Marino alone. Nothing in the repository records
  Dunbar's agreement; nothing contradicts it either, and his own 2018
  declaration (ISC) is also permissive and GPL-compatible. Whichever of the
  two applies to Dunbar's code, a GPL-3.0 collection may include it.
- **What it covers**: "this software and associated documentation files". In
  this repository the game's art (SVG in `index.html` and the JS template
  strings), the levels (`src/levels.js`), the music and sound effects (note
  lists in `src/sound.js`) and the design files in `refs/` are all files of
  the repository; nothing carries a different notice. The repository
  evidence supports MIT for all of them. The post-mortem confirms they are
  the authors' own work ("Custom design and music/sfx").

## Licensing matrix

| Component | Origin | Author | Licence | Evidence | GPLv3 compatibility | Risk |
|---|---|---|---|---|---|---|
| Engine: game loop, physics, collision, entities, input, state (`index.js`, `src/body.js`, `guy.js`, `bar.js`, `spikes.js`, `goal.js`, `counter.js`, `keys.js`, `title.js`, `controls.js`, `sleep.js`, `create.js`, `dimensions.js`) | written for the jam | mostly Dunbar, some Marino (git log) | MIT (ISC declared earlier) | `LICENSE`, `package.json`, git authorship | compatible | low |
| Rendering (SVG DOM, CSS colour swap, `styles.css`) | written for the jam | Marino, Dunbar | MIT | as above | compatible | low |
| Level editor (`src/editor.js`, in-game; `editor.html`/`editor.js` standalone) | written for the jam | Dunbar (git log) | MIT | as above | compatible | low |
| Level data, 25 levels (`src/levels.js`) | designed for the jam (`cl.ly` screenshots in comments) | Marino 13 commits, Dunbar 3 | MIT | as above | compatible | low |
| SVG art: title, menu, controls screen, HUD digits, spikes, death animation (`index.html`) | drawn for the jam, run through SVGOMG | Marino | MIT | as above; post-mortem | compatible | low |
| Character sprite (SVG rects in `src/guy.js`) | designed by Marino with his son | Marino (and son, as idea) | MIT | post-mortem | compatible | low |
| Goal star outline (path in `src/goal.js`; same shape scaled in the title menu) | unknown: the path looks like a 24×24 icon-set glyph (rounded star, `a1 1 0 0 1` arcs) | not identified | MIT as part of the repository; underlying shape origin unknown | a web search for the path string found no source; it matches neither Feather, Tabler, Heroicons, Bootstrap nor Radix stars | presumed compatible | low: a five-point star is a basic shape; most icon sets are MIT/ISC/CC0 anyway |
| Custom typeface: menus and texts as SVG paths in `index.html` | designed for the jam | Marino | MIT | post-mortem; `refs/onoff.otf` | compatible | low |
| `refs/onoff.otf`, `refs/onoff.sketch`, `refs/onoff_font.sketch` (design sources, not used at run time) | added 2018-10-24 | Marino | MIT | in the licensed repository | compatible | low |
| Music: two-part theme and winning song (note lists in `src/sound.js`) | composed for the jam ("humming a really silly tune") | Marino | MIT | post-mortem; git log | compatible | low |
| `refs/onoff_theme.m4a` (recording, not used at run time) | added 2018-10-25 | Marino | MIT | in the licensed repository | compatible | low |
| Sound effects (jump, on, off, goal, death: 2 or 3 notes each through TinyMusic) | "recreated" by ear after effects heard on OpenGameArt; no OpenGameArt file is used | Marino | MIT | post-mortem | compatible | very low: no sample is copied and two- or three-note figures are not protectable expression |
| Procedural audio engine: TinyMusic (`src/tinymusic.js`) | kevincennis/TinyMusic, `dist/TinyMusic.js` at `ebc559c` (v1.0.0, 2016) | Kevin Ennis (and contributor Prayag Verma's typo fix) | MIT, "Copyright (c) 2014 Kevin Ennis" | diff against upstream: identical except the UMD wrapper replaced by two `export` keywords | compatible | low, **but the copy carries no notice**: the restoration must add Ennis's MIT notice |
| Fonts at run time | none loaded; the editor dialog uses CSS `'helvetica neue', helvetica, arial, sans-serif` from the user's system | n/a | n/a | `styles.css` | n/a | none |
| Build-time dependencies (rollup, uglify-es, html-minifier, cssnano, postcss-cli, http-server and their trees, 398 packages) | npm | various | permissive (MIT/BSD/ISC family; not audited package by package) | `package-lock.json` | irrelevant: not distributed, not needed | none for the restoration |
| Runtime dependencies | none | | | no `<script src>` or URL to another host; only request besides the three files is the browser's own `/favicon.ico` | | none |
| External resources | `cl.ly` links in comments (dead), imgur images in the README (not vendored) | | | | not distributed | none |
| js13k `cover.jpg`, `thumbnail.jpg` | js13k website metadata, added by the js13k bot "for onoff by @starzonmyarmz" | presumably Marino's submission images | presumed MIT (they sit in the MIT-licensed mirror) | `.website/` in `js13kGames/onoff` | presumed compatible | low; not needed by the game |
| Hosted single-file copy | re-packaged by the js13k platform from the zip | the authors' code | MIT | byte/behaviour comparison | compatible | low; not needed |
| Third-party contributions | none: two committers only; no merged pull request from others | | | git log | | none |

## Classification

- **Verified compatible**: engine, rendering, editor, levels, SVG art,
  typeface, music, design files (MIT by the authors, repository evidence);
  TinyMusic (MIT, upstream licence verified and copy diffed).
- **Presumed compatible**: goal star outline (shape origin unidentified);
  SFX inspiration (no copying); js13k cover and thumbnail (not needed).
- **Needs more evidence**: Brad Dunbar's explicit agreement to the 2021 MIT
  notice. Not a blocker, since his own 2018 ISC declaration is also
  compatible; worth recording if he can be asked (the collection's policy on
  contacting authors applies; this audit does not contact anyone).
- **Incompatible**: none found.
- **To replace or exclude**: none.

## Obligations for a restoration

1. Keep `LICENSE` (MIT, Marino and Dunbar) with the original files, and the
   TinyMusic MIT notice (Kevin Ennis) next to `src/tinymusic.js`, which today
   lacks it. Mention the ISC field of `package.json` in `PROVENANCE.md`.
2. New restoration code under `GPL-3.0-or-later` (owner decision D5,
   2026-12-08, as the rest of the collection). The MIT files stay MIT; the
   combined work is distributable under GPL-3.0 or later.
3. Do not vendor the imgur images or anything else from outside the licensed
   repository.
4. Do not use "ONOFF" for anything but this game; it is the authors' title
   and is kept as such.
