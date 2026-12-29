# Xonix-Jahu: M0 report

Date: 2026-12-29. Scope: archaeology and rights only. No game code written,
nothing committed or published.

## Verdict

**GO**, for a direct port of Jan Hubicka's code to JavaScript.

The grant is GPL-2.0-or-later, read in the author's own README. The sources are
complete, the original builds and runs, development stopped in 1995, and no web
port was found.

One point is not clean and does not touch the port: the two GIF loader files
taken from xgif (`xgif.h`, and Bradley's changes in `xgifload.c`) have no
licence grant, and they sit inside the archives in `reference/`. If every file
stored in the repository must have a stated licence, the verdict is **HOLD**
until the two `.tar.gz` files are removed, keeping URLs and checksums.

## Evidence

| Requirement | Finding | Where |
|---|---|---|
| Original sources | Author's archive still online, contents identical to Debian's `orig` | [archaeology.md](archaeology.md) |
| Licence of code and data | GPL-2.0-or-later, primary source | [license-audit.md](license-audit.md) |
| Assets | No sounds, fonts, levels or pictures shipped; logo and ball come from the code | same |
| Abandonment | Last upstream release 1.1 (1995); Debian removed it in 2004 as orphaned; one compile-fix fork from 2021, inactive | [upstream-history.md](upstream-history.md) |
| No web port | None derived from this program | [web-port-research.md](web-port-research.md) |
| Builds and runs | Yes, with three `exit` calls fixed, on an 8-bit X server | [technical-analysis.md](technical-analysis.md) |

## Open items

1. Keep or remove the two `.tar.gz` archives (see the verdict).
2. Wayback Machine search: done later on 2026-12-29. Nothing changes the
   licence; see [upstream-history.md](upstream-history.md).
3. Page title: "Xonix-Jahu" or the author's "XONIX". No trademark register was
   searched.
4. Not observed running: level completion, score, game over, GIF mode.

## The port the owner asked for

A direct and conservative port of the C sources, not a reimplementation:
function by function, with `specs/port-map.md` and the original as the
executable oracle. This is possible with what is here.

Choices to settle at the start, with the default proposed:

| Choice | Proposed default |
|---|---|
| Original quirks (no safe border, same first level, doubled "Up to limit" figure) | Keep, and document |
| Crashes and undefined behaviour (24-bit, empty GIF folder, signal handler) | Fix |
| Background GIF feature | Keep as "choose a picture", browser decoder |
| Font | Bitmap copy of the X `10x20` font, after checking its public domain notice |
| Colours | The author's `Xonix.ad` (Sky Blue), not Debian's |
| Title screen | The original ball logo, also used for the cover |

New for the web, outside the original: touch controls (hold to move), Italian
and English text, responsive scaling, pause.

## Effort

Estimates of Claude's working time in a session, not counting your review or
tests on real phones.

| Step | Content | Estimate |
|---|---|---|
| M1 | Port, port map, oracle harness, tick-by-tick comparison | 2 to 3 hours |
| M2 | Page: canvas, touch, Italian and English, responsive | about 1 hour |
| M3 | Release files, tests, cover, root card and README links | about 1 hour |

These are rough: the port itself is small, and the comparison with the original
is where the time can grow.
