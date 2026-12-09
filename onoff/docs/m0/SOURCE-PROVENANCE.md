# ONOFF: source provenance

All recovered artefacts are under `onoff/reference/onoff/`, unmodified, and
listed with SHA-256 in `reference/onoff/SHA256SUMS` (check with
`sha256sum -c SHA256SUMS` from that folder). `onoff/.gitattributes` marks
`reference/**` as `-text` so git's `core.autocrlf=true` cannot rewrite them.
Download date for everything: **2026-12-08**.

## Sources consulted

| Source | URL | Identity |
|---|---|---|
| Author repository | https://github.com/starzonmyarmz/js13k-2018 | default branch `gh-pages` @ `cb1e2e4615af6195aeb0dade06c08738511dd3b6`; branch `jumpin` @ `9154e4dedad441d39eaf607e28d9405baabede6b` (merged); no tags; archived |
| js13kGames mirror | https://github.com/js13kGames/onoff | fork; `gh-pages` @ `af08496166fd0cfd198630ba197a4008b6468834`; adds `.website/` |
| Entry page | https://js13kgames.com/games/onoff (= `/entries/onoff`, `/2018/games/onoff`) | rendered text saved |
| Hosted game | https://play.js13kgames.com/onoff/ | single HTML file saved |
| TinyMusic | https://github.com/kevincennis/TinyMusic | `master` @ `ebc559c` (2016-02-04), package version 1.0.0 |

## What is kept, and why

| Path under `reference/onoff/` | What | How obtained |
|---|---|---|
| `original-source/js13k-2018-cb1e2e4/` | Full tree of the last commit (game code identical to `43db207`) | `git -c core.autocrlf=false archive cb1e2e4`; every file checked against its git blob (0 mismatches) |
| `original-source/js13k-2018.bundle` | Complete history, both branches (`git bundle verify`: okay) | `git bundle create --all` |
| `competition-release/game.zip` | The js13kGames 2018 submission, 12,340 bytes | `git show af08496:.website/game.zip` (raw blob) |
| `hosted-copy/play.js13kgames.com-onoff-index.html` | Today's hosted single-file re-packaging | `curl` |
| `documentation/js13k-website-README.md`, `-cover.jpg`, `-thumbnail.jpg` | js13k entry metadata, cover and thumbnail | raw blobs from `af08496` |
| `provenance/git-log-*.tsv`, `refs-*.txt` | Full commit logs (hash, parents, date, author, subject) and refs of both repositories | `git log --all`, `git show-ref` |
| `provenance/github-api/` | API snapshots: both repositories, TinyMusic, the fork list, compares of the three diverging forks | `api.github.com` |
| `provenance/js13kgames-pages-rendered-2026-12-08.txt` | Rendered text of the entry page and the 2018 overview | headless Chrome |
| `provenance/tinymusic-ebc559c/` | Upstream TinyMusic `LICENSE`, `README.md`, `package.json`, `dist/TinyMusic.js` | raw blobs from `ebc559c` |
| `provenance/external-images-not-vendored.txt` | Hashes of the post-mortem's imgur images (not vendored: outside the licensed repository) | `curl`, hashed |

The structure asked for (`original-source/`, `competition-release/`,
`documentation/`, `provenance/`, `SHA256SUMS`) is kept, with one addition,
`hosted-copy/`, because the hosted file is neither the source nor the
submission. See `RESTORATION-ROADMAP.md` for the open question about
`reference/` in a game that will be classed as *Restored*.

## Readable sources versus competition build

| | Readable sources (`cb1e2e4`) | Competition zip | Hosted copy |
|---|---|---|---|
| Files | `index.html`, `index.js`, `styles.css`, 14 ES modules in `src/`, `editor.html`/`editor.js` | `onoff/index.html` (14,966 B), `onoff/index.js` (26,717 B), `onoff/styles.css` (1,902 B) | one HTML file (43,886 B) |
| JS | ES modules, unminified, with comments | one rollup ES bundle, minified by uglify-es (`-cm --toplevel`) | the zip's JS re-minified, inlined as a classic `<script>` at the end of `<body>` |
| Editor page `editor.html` | yes (standalone, all 25 levels) | no (only the in-game editor) | no |
| Runs from `file://` | no (module scripts blocked by CORS) | no (same) | **yes** |

### The competition zip is a build of the sources

With the original toolchain installed from the committed
`package-lock.json` (`npm ci --ignore-scripts`: rollup 0.65.0, uglify-es
3.3.9, html-minifier 3.5.20, cssnano 4.1.0, postcss-cli 6.0.0, on Node
24.20.0), the steps of `bin/build` applied to `43db207` reproduce all three
files of `game.zip` **byte for byte**
(`evidence/m0/rebuild-competition-zip.txt`). This is the strongest provenance
level available: the readable sources are proven to be the submitted game.
The rebuild ran in a scratch folder; the obsolete toolchain is not needed by
any future milestone, because browsers run the ES modules directly.

### The hosted copy behaves like the zip

Its CSS is byte-identical to the zip's; its JS differs (re-minification,
26,543 vs 26,717 bytes) and its HTML is re-serialised. Behavioural
equivalence was checked by replay (see `GAMEPLAY-SPECIFICATION.md`): on all
25 levels, sources, zip and hosted copy produced identical per-frame states.

## Build instructions (original)

`npm run build` runs `bin/build` (bash): postcss + cssnano on `styles.css`,
html-minifier on `index.html`, `rollup -f es index.js | uglifyjs -cm
--toplevel`, then `zip onoff.zip onoff/*`. `npm run server` runs
`http-server -op 1313 .`. `package.json` names the package `js13k-2018`,
author Brad Dunbar, `"license": "ISC"` (see `LICENSE-AUDIT.md`).

## Copyright and licence notices found

- `LICENSE` (added 2021-10-08 by Daniel Marino): MIT, "Copyright (c) 2018
  Daniel Marino and Brad Dunbar".
- `package.json` (2018-08-28, Brad Dunbar): `"license": "ISC"`.
- `src/tinymusic.js`: no notice in the file. Upstream's notice is in its
  `LICENSE` (MIT, "Copyright (c) 2014 Kevin Ennis"), kept here under
  `provenance/tinymusic-ebc559c/`.
- No other notice, header or attribution in any file.
