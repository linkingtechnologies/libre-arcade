# Pente (W. Shubert): licence audit

Date: 2026-12-29. Version examined file by file: 2.2.5. This is not legal advice.

## Outcome in brief

- The engine (rules, search, evaluation) is **GPL-2.0-or-later**, therefore
  compatible with GPL-3.0.
- The package as a whole must **not** be considered GPLv3: it contains files
  without an "or later" grant, third-party material and, in Debian, GPL-2-only
  parts.

## The "or later" grant

Three pieces of evidence read directly in the sources (2.1.11, 2.2.1, 2.2.2,
2.2.5):

1. `configure.h.in` carries the full text: GPL "either version 2 of the
   License, or (at your option) any later version", © 1994-1995 William Shubert.
2. The `.c` and `.h` files of `src/` and `wmslib/` carry Shubert's copyright and
   `See "configure.h.in" for more copyright information.` `Makefile.in` uses
   the same wording.
3. `README` says instead "covered by the Gnu General Public Licence version 2",
   without "only" and without "or later". `cio.c` and `textio.c` print the same.

Reading adopted: the specific grant in the files prevails over the README summary
for the files that refer to it. For files without the reference only the README
sentence remains, and we treat them as **GPL-2.0-only**.

`COPYING` is the GPL v2 text (an English copy with the old FSF address).

## Matrix by component

| Component | Holder | Licence and evidence | With GPL-3.0 | Proposed use |
|---|---|---|---|---|
| `src/board.*`, `src/play.*`, `src/pente.h` | Shubert | GPL-2.0+ (reference) | yes | yes |
| `src/comp/*` (AI) | Shubert | GPL-2.0+ (reference) | yes | yes |
| `wmslib/src/wms/rnd.*` (random generator) | Shubert | GPL-2.0+ (reference) | yes | yes, if the oracle needs it |
| `src/pente.c`, `src/textio.c`, `src/cio.c` | Shubert | GPL-2.0+ (reference) | yes | study only |
| `src/xio/*` except the two below, rest of `wmslib` | Shubert | GPL-2.0+ (reference) | yes | study only |
| `src/xio/remAcc.c` | Shubert (presumed) | **no header**; only the README (v2) | not demonstrated | exclude |
| `src/xio/strings.c`, French texts | Eric Dupas (translator) | contribution thanked in README, man page and help; no licence of its own | implicit | do not reuse |
| `src/xio/strings.c`, Italian texts | Andrea Borgia (translator) | as above | implicit | do not reuse |
| `strings.c`, "Copying" pages | FSF | GPL text, verbatim copies only | n/a | do not reuse |
| `man6/pente.6` | Shubert, rewritten in part by Yary Hluchan; changes by A. Dahlqvist | no header; README (v2) | not demonstrated | study only |
| `README`, `configure.in` | Shubert | no header | not demonstrated | study only |
| `configure` | FSF (autoconf) | unlimited permission to copy and modify | yes | not needed |
| `install-sh` | X11R5 | no text in the file; Debian records it as X11 | yes (if X11) | not needed |
| `src/pe_snd.c` `move_buf` | Shubert | comment: "Me rapping on my box of business cards" | GPL-2.0+ | reusable with credit |
| `src/pe_snd.c` `capture_buf` | Shubert | comment: "Artificially generated" | GPL-2.0+ | reusable with credit |
| `src/pe_snd.c` `gameover_buf` | Shubert (presumed) | no comment on the origin | GPL-2.0+ for the file | reusable, origin undocumented |
| sounds in `wmslib` (`i_snd.c`, `menu_snd.c`) | Shubert | comments on his own recordings (scissors, rubber band, tongue) | GPL-2.0+ | not needed |
| cursors (`rcur.c`), plasma board (`plasma.c`) | Shubert | part of the code | GPL-2.0+ | not needed |
| X11 fonts (Bitstream Charter) | third party | **not included**, only requested by name | n/a | none |
| Andreas Stolcke's `vroot.h`, copied into `i_win.c` **in 2.2.1** | Stolcke | only "From vroot.h by Andreas Stolcke"; original licence not verified | not demonstrated | do not use 2.2.1; removed in 2.2.2 |
| `pente.gif` on the author's page | not declared | not in the tarball, no licence | no | neither download nor use it |
| text of the author's web page | Shubert | no licence | no | quotation only |
| `debian/*` and patches | Debian maintainers | **GPL-2** (without "or later") according to `debian/copyright` 2.2.5-13 | **no** | do not incorporate |
| `debian/pente.png` (128×128) | Everaldo Coelho (Crystal) | LGPL-2.1, see below | yes | do not use |

## The icon added by Debian

- `debian/copyright` up to 2.2.5-11 says: icon `games-board.png` from the Crystal
  theme, taken from the Open Icon Library, "released ... under the GNU Lesser
  General Public License 2.1". It does not name the author and does not say "or
  later".
- The DEP-5 rewrite (2.2.5-12) names Everaldo Coelho, states that no copyright
  years are known, writes `License: LGPL-2.1` but under that name reproduces the
  text "either version 2.1 of the License, or (at your option) any later
  version".

The two versions do not say the same thing. I did not verify the licence at the
source (Crystal theme or Open Icon Library). There is no need to: the project
will have its own graphics.

## Dependencies

| Dependency | Used for | Licence | Problem |
|---|---|---|---|
| libc, libm | everything | system | none |
| curses/ncurses | screen interface | MIT-X11 | none |
| Xlib (X11R3+) | graphical interface | MIT/X11 | none |
| `linux/soundcard.h` or `sun/audioio.h` | sounds | system | OSS, obsolete |

`wmslib` is not an external dependency: it is Shubert's library, included. There
is no third-party game engine. A JavaScript port would inherit no dependency.

## The name "Pente"

- It is a trademark of the board game. The USPTO register (serial 73139168,
  registration 1118316 of 15 May 1979) shows it "registered and renewed" in 2019,
  according to Justia.
- The current holder is Hasbro according to Wikipedia and the rule book of
  Winning Moves, which uses it under licence. The owner field in the register was
  not read directly. European trademarks not checked.
- The board game is Gary Gabrel's (1977). Shubert himself, in the help text,
  presents it as the English name of the Asian game ni-nuki.

Consequence: a Libre-Arcade game must **not** be called Pente, nor use its logo,
graphics or the text of the commercial rule book. "Pente" is to be used only to
credit the historical program. The folder `pente/` is allowed by the
collection's rule (name of the historical project, like `netris/`), but if the
game is published it is better renamed with the new title.

Abstract rules are normally not protected by copyright; names, texts and graphics
are.

## Obligations for a derivative work

Porting the engine to JavaScript is a derivative work: it must be distributed
under the GPL (GPL-3.0 for this collection, thanks to "or later"), with William
Shubert's copyright, a statement of the changes and the source.
