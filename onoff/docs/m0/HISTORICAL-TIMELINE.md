# ONOFF: historical timeline

Every date below comes from a git object, a GitHub API field or a page saved
under `reference/onoff/provenance/`. Times are given as recorded (author
times are `-04:00`, US Eastern daylight time). Where a fact could not be
verified it says so.

## The competition

- **js13kGames 2018**: theme "Offline", 13 August 13:00 CEST to
  13 September 13:00 CEST 2018 (text of `https://js13kgames.com/2018`,
  rendered 2026-12-08, in `provenance/js13kgames-pages-rendered-2026-12-08.txt`).
- **Authors**: Daniel Marino (GitHub `starzonmyarmz`) and Brad Dunbar
  (`braddunbar`). The git history has exactly these two committers: 99 commits
  by Marino, 73 by Dunbar. No commit, merge or pull request by anyone else.
  The post-mortem says Marino's son helped design the character (an idea, not
  a commit).
- **Ranking**: the entry page shows "Overall rank **6** / 150" and, for size,
  "12340 bytes; rank 171 of 273 by smallest archive". So 273 entries were
  submitted; the page does not say what the 150 counts (most likely the
  entries ranked in ONOFF's category, Desktop, but that is an inference).
  `js13k-candidates.md` at the collection root says "6/273"; the site's own
  figure is 6/150.
- **Expert feedback** shown on the entry page is dated 30 September to
  5 October 2018 (Jimmy Joe McGurl, Christer Kaitila, Mike Cook, Abiyasa
  Suhardi, Pedro Fortuna among others).
- GitHub's blog post "13 Games in ≤ 13kB of JavaScript · js13kGames 2018"
  (2018-10-05) lists ONOFF among its highlights (found by web search, not
  saved).

## Development (author repository `starzonmyarmz/js13k-2018`)

| Date | Commit | Event |
|---|---|---|
| 2018-08-13 13:26 | `9c1ef94` | Initial commit (Marino), the day the jam opened. Repository created 2018-08-13T17:26:29Z (API). |
| 2018-08-13/14 | `f4006fc`, `29da412` | First animations, title screen, colour swapping. |
| 2018-08-22 | `9154e4d` | Last commit of branch `jumpin` (Dunbar, "finish animation"); fully merged into `gh-pages`. |
| 2018-08-28 | `473d0b0`, `96ab2e7` | `package.json` appears (Dunbar): minified CSS and JS. Declares `"license": "ISC"`. |
| 2018-09-02 | `575ad0b`, `87d5909` | Levels module, ES modules, local server. |
| 2018-09-06 | `7b7ead7` | First song merged; music and SFX through TinyMusic (loaded as a separate `TinyMusic.min.js`). |
| 2018-09-09 | `4a7da35` | "20 levels!" |
| 2018-09-10 | `ff79c39`, `1d51a7c` | Visual grid for the editor; "the rest of the levels". |
| 2018-09-11 | `899facb` | Gamepad support. |
| 2018-09-12 07:55 | `22cf3e6` | TinyMusic copied into `src/tinymusic.js` and rolled up with the rest. |
| 2018-09-12 | `25bdc0b`, `f32a209`, `fb28ecb` | Play edited levels from the URL; congratulations screen; winning music. |
| 2018-09-12 16:50:32 | **`43db207`** | **"fix typo": the last commit that touches game code.** 20:50 UTC, about 14 hours before the deadline (13 September 11:00 UTC; corrected in M5, it said 16). |
| 2018-09-12 | (zip) | Competition `game.zip`: three files stamped 2018-09-12 21:20 (local time of the packer). |
| 2018-09-16 | `11edf84` … `537c8b3` | Post-mortem, images and links added to README.md. |
| 2018-10-24 | `293b9f9` | "Game design resources": `refs/onoff.otf`, `refs/onoff.sketch`, `refs/onoff_font.sketch`. |
| 2018-10-25 | `3a8c4fa`, `88f24e3` | README tweak; "song": `refs/onoff_theme.m4a`. |
| 2021-10-08 09:56 | **`cb1e2e4`** | "Create LICENSE": MIT, "Copyright (c) 2018 Daniel Marino and Brad Dunbar". Last commit. |
| 2026-10-28 23:16 | (API) | Repository archived. The API reports `archived: true`; `updated_at` is 2026-10-28T23:16:35Z while the last push is 2021-10-08, consistent with archiving on that day. GitHub does not expose the archival date as such, so this is strong circumstantial evidence, not a recorded event. |

## The js13kGames mirror (`js13kGames/onoff`)

- A GitHub fork of the author repository, created 2018-09-12T20:31:51Z (API),
  during submission. Not archived.
- It holds every author commit up to `cb1e2e4`, plus two bot commits:
  `a3ee577` (2026-05-28, "Initialize `.website` directory", reviewed by
  `alcore`) adding `.website/game.zip`, `cover.jpg`, `thumbnail.jpg`,
  `README.md`; and `af08496` (2026-09-24, "Update genres").
- `.website/game.zip` (12,340 bytes, the size the entry page reports) is the
  competition archive.

## Later distributions and forks

- `play.js13kgames.com/onoff/` serves a **single-file re-packaging** of the
  competition zip (CSS inlined byte-identical, JS re-minified and inlined as
  a classic script, HTML re-serialised). Saved 2026-12-08. It behaves
  identically (see `GAMEPLAY-SPECIFICATION.md`).
- 38 forks of the author repository (API, 2026-12-08). All but four are
  untouched copies. The four that diverge are third-party and none is by the
  authors: `devsnes/nooff` (9 commits titled "update", 2023-03, rewrites
  many files), `dherault/onoff` (Firebase hosting, 2022-10),
  `MiguelRodriguezR/js13k-2018` ("new haircut", a guy sprite change, 2019-03),
  `Dom-fun/js13k-2018` (no divergence). No later release by the authors
  exists.

## Post-mortem and other documents

- Post-mortem by Daniel Marino in the repository README (2018-09-16), linked
  from the entry page. Main points used in these documents: concept dating
  from a Phaser prototype years earlier; SVG chosen over canvas; custom
  typeface; TinyMusic for music and SFX; SFX recreated by ear after effects
  heard on OpenGameArt; level editor written with five days left; gamepad,
  URL level sharing and the winning song added in the last 12 hours.
- Three images linked from the post-mortem live on imgur, outside the
  repository (still online 2026-12-08). Hashes only, in
  `provenance/external-images-not-vendored.txt`.
- The README's link to the GitHub project board (`/projects/1`) now returns
  404. The 25 `cl.ly` screenshot links in `src/levels.js` comments are dead
  (404).
- No historical gameplay recording was found (one web search; video sites
  were not searched exhaustively). The js13k cover and thumbnail images and
  the screenshots taken here are the only pictures.

## Differences between the submission and the latest source

None in the game. Rebuilding `43db207` with the 2018 toolchain from the
committed lockfile reproduces the three files of `game.zip` byte for byte
(`evidence/m0/rebuild-competition-zip.txt`), and between `43db207` and
`cb1e2e4` only `README.md`, `LICENSE` and `refs/` change. The readable
sources at `cb1e2e4` therefore *are* the competition game.

## Baseline to preserve

**`cb1e2e4` source tree**, whose game files are those of `43db207`, the
proven source of the competition build. It is both the readable engine and
the submitted game; it adds only the explicit MIT licence. The competition
zip is kept as the behavioural oracle, the hosted copy as a secondary
witness.
