# XPat2 1.07: licence audit

Source examined: `xpat2_1.07.orig.tar.gz` (SHA-256 `d8d2725c…`), with 1.04, 1.06,
the Debian packaging and the Spider distribution (`spider.tar.Z`, ibiblio) for
comparison. This is a reading of the notices, not legal advice.

## Which GPL

`etc/COPYRIGHT.xpat2` and the header of `src/xpat.h` say: GNU GPL, "either
version 2 of the License, or (at your option) any later version". The other
source files say "see COPYRIGHT.xpat2". The same text is already in 1.04.
**XPat2's own code is GPL-2.0-or-later.** Evidence: primary source.

The LSM file and the manual only say "GPL". The manual limits the GPL to "all
code which is not covered by spider copyrights". BSD ports say `GPLv2+`.
Debian's `copyright` file says "GPL-2+Spider" for `Files: *` and admits that
"the copyrights vary quite a bit in reality".

## Other rights holders

| Holder | Material | Terms |
| --- | --- | --- |
| Heiko Eißfeldt, Michael Bischoff (1993, 1994) | XPat2 | GPL-2.0-or-later |
| Donald R. Woods, Sun Microsystems (1989) | NeWS Spider, card images | Permissive: use, copy, modify, sell; keep notices; no use of names in advertising |
| David Lemke, Network Computing Devices (1990) | X11 Spider | Same form, permissive |
| Heather Rose, Sun Microsystems (1990) | Named in `COPYRIGHT.Spider` | Same form. The text is garbled: a sentence repeats and Donald Woods's name appears in Rose's block |
| MIT (1987, 1988) | `Tableau.h`, `TableauP.h` (widget template) | MIT/X permissive |
| Troll Tech (1992–1998) | `XQt-main.cpp`, `XQtWindow.h` | "may be used, distributed and modified without limitation" |
| Fabio Bozzetto, Markus Oberhumer (1998) | `lib/PySol-*` | GPL-2.0-or-later |
| EWT Consulting (1990, 1991), Serge Vakulenko | `lib/russian/sq01.bdf` | Declared public domain in the font |
| Christian Anzenberger (1999) | Motif interface | **No licence found** (see below) |

The Spider notices are compatible with the GPL. They must travel with the
derived files; `etc/COPYRIGHT.Spider` does that.

## What comes from Spider

Measured by comparing the files with the Spider distribution:

- `src/face.bm`: all 12 court bitmaps are pixel for pixel the top halves of Spider's.
- `src/suit.bm`: 7 of its 9 arrays are identical to Spider's.
- `src/rank.bm`: carries the Woods/Lemke header; data differs.
- `src/X-gfx1.c`: 154 of its 460 significant lines appear verbatim in Spider.
  Smaller shares in `X-gfx2.c` (43/455), `Xlib-windows.c` (22/99), `X-cards.c` (12/63).
  These files carry only the "see COPYRIGHT.xpat2" line, so both notices apply.
- `lib/default/Pictures.xpm`: no notice. Seen by eye, it is a coloured version
  of the same court drawings; the manual says the court cards "were coloured".
- **No engine file** (`rules.c`, `moves.c`, `hints.c`, `r_*.c`, `util.c`,
  `loadsave.c`, `commands.c`) shares code with Spider by this measure.

The line comparison finds verbatim copies only, not rewritten code.

## Problems

1. **Motif interface.** 27 files (`Xm-*.c`, `Xm-*.h`) say "see COPYRIGHT.motif"
   and "see README.motif". Neither file is in 1.04, 1.06, 1.07 or the Debian
   packaging. `Xm-ostype.h` has no notice at all. The author's intent to
   contribute to a GPL program is likely, but it is not a licence. Excluded.
   The older Motif code (`Xm1-*`) is Bischoff's and is under the GPL.
2. **Card backs.** `Cardback6` is a photograph of a woman's face, with no source
   or permission. `Cardback4` is a scanned hand, `Cardback2` is Tux without
   Larry Ewing's attribution, 0, 1, 3 and 5 name no author. `Background.xpm` is
   the X logo. All excluded.
3. **Joker, extra rank and suit bitmaps, `french.cards`, `small.cards`.** No
   author or origin. Excluded.
4. **Sounds.** No author, licence or embedded credit. Excluded.
5. **Icons.** `src/Xpm*`, `Xpat2*.pm`, `src/*.xpm`: no notice; directory names
   suggest KDE and GNOME icons. Excluded.
6. **Random generator** (`util.c`). The file is GPL by its header. Its inner
   comments ("Call once before using lprand") suggest a transcription of an
   existing subtractive generator whose origin is not stated. Low risk; a new
   project should write its own.

## Documentation and texts

The manual, man page, rule help and translations have no per-file notice. They
are covered by the program's GPL statement; translators and contributors are
named in `etc/CREDITS`. The manual and man page reproduce the Spider notices.
`help.Spider` is a rewriting: only 1 of 130 long lines matches Spider's
`doc.rules`. Confidence: medium (no per-file statement).

## Matrix by file group

| Group | Licence | Evidence | In filtered tree | Reuse |
| --- | --- | --- | --- | --- |
| Engine and state: `moves.c`, `rules.c`, `commands.c`, `xpat.h`, `xpatgame.h` | GPL-2.0+ | headers | yes | yes |
| Rules: `r_*.c`, `rules.template` | GPL-2.0+ | headers | yes | yes |
| Hints: `hints.c` (and `good_hint` in rules) | GPL-2.0+ | header | yes | yes |
| Replay and save: `loadsave.c` | GPL-2.0+ | header | yes | yes |
| Deal generator: `util.c`, `moves.c` shuffle | GPL-2.0+ | header | yes | with note 6 |
| `messages.c` | GPL-2.0+ | header | yes | yes |
| `layout.c`, `arrows.c`, `options.c`, `usage.c`, `X-loadcards.c`, `xpatgeo.h`, Qt files without header | GPL (general statement) | manual | yes | preserve; no version stated per file |
| Athena, Xlib, XView, old Motif interfaces (`X*-*.c`, `Xaw-*`, `Xlib-*`, `Xv-*`, `Xm1-*`) | GPL-2.0+, some with Spider lines | headers | yes | not needed |
| `Tableau*.h` | MIT/X | headers | yes | not needed |
| Spider bitmaps `face.bm`, `rank.bm`, `suit.bm`, `Pictures/Ranks/Suits.xpm` | Sun/NCD permissive (xpm: derived) | headers, comparison | yes | avoid |
| `logo.bm`, `pat.bm`, `rule.bm`, `r.bm`, `smallrank.bm`, `clip*.bm`, `gray1.bm`, `stipple.bm`, `dummy.xpm` | GPL (general statement) | none per file | yes | no |
| `lib/PySol-*` | GPL-2.0+ | COPYRIGHT | yes | no |
| Russian font | public domain | font header | yes | no |
| Help, manual, translations | GPL (general statement) | manual, CREDITS | yes | with credits |
| Motif GUI `Xm-*`, its resource files | unresolved | missing file | no | no |
| Card backs, background, joker, `makecards` bitmaps, `*.cards` | unresolved | none | no | no |
| Icons, sounds | unresolved | none | no | no |
| `etc/xpat.log` | not an asset | holds user and host names | no | no |

## Effect of the exclusions

The engine builds and plays all 16 variants from
`reference/xpat2-1.07-filtered/` alone (tested with the harness). The X11
programs would not build from it unchanged: `X-gfx1.c` includes `Joker.bm`, and
the Qt interface includes the toolbar icons. Code preservation is not affected;
a faithful screen is.

## New decks

Grugnetto's Klondike already ships two CC0 decks (`letele/playing-cards`,
`SONDLecT/woodcut-cards`), documented in
[`klondike/THIRD_PARTY_NOTICES.md`](../../klondike/THIRD_PARTY_NOTICES.md).
