# Awale: M0 report

Date: 2026-12-31. No port code was written for this report.

## Decision (2026-12-31)

The maintainer chose Xawele, with the line that says who won as our addition. The port is in this folder; the archive of
Xawele is now in `reference/`.

## Verdict

**GO for Xawele** (awele 1.0 by Jean-Paul Berroir, 1995), proposed; the maintainer decides. It has the richer original: a
drawn board, seeds moving hole by hole, six levels, rules in English and French. Christian Obrecht's version is also free to
port, and much plainer. Free Awale is a different program with releases up to 2015 and is not proposed.

## The candidates

| Program | Author, date | Licence, as read in the sources | Form |
|---|---|---|---|
| Xawele (awele 1.0) | Jean-Paul Berroir, December 1995 | permissive notice in `COPYRIGHT` (use, copy, modify, distribute, without fee); the manual page says GPL, no version | Tcl/Tk script (491 lines) and C |
| awale 0.1 | Christian Obrecht, 1999 | GPL-2.0-or-later (file header) | C, text terminal |
| awele 0.9 | Christian Obrecht, 2000 | GPL-2.0-or-later (README and header) | C, GTK+ 1 |
| Free Awale 1.6 | Alain and Laurent Le Bot, Diana Martin de Argenta, 2006-2015 | GPL-2.0-or-later (header) | C and Tcl/Tk |

The two notices of Xawele are both by the author. The one in `COPYRIGHT` is permissive and allows a port under
GPL-3.0-or-later; both are recorded.

## Sources

| Archive | Bytes | SHA-256 | From |
|---|---|---|---|
| `awele1.0.tgz` | 15,796 | `3ff81fa20ee01016610696968d0808cfa339bc25fc906e3a32d389f159f970b6` | distcache.freebsd.org (equals the checksum in the FreeBSD port) |
| `awale.0.1.tar.gz` | 9,815 | `3cff2fc3f353ab9a39d73949aab3b68725f6d5de141702bdcf444d50622497a7` | Planète Linux 9, CD 2 (archive.org `planete-linux-9`) |
| `awele-0.9.tgz` | 12,731 | `e24a6d8fc3a84cfef85b7218fd69f248a854c2b9f4e09b7ffbd396ee2869cf89` | Planète Linux 9, CD 2 (archive.org `planete-linux-9`) |
| `awale-1.6.tar.gz` | 490,881 | `f5118dbfe50de21d64b950e1824388362b98bcfaed9b8f0d2c7353617e24de55` | download.savannah.gnu.org mirror |

For this report the archives were fetched into a temporary folder; only Xawele's was then added to the repository.

## Abandonment and existing ports

Searched: the web, GitHub repositories and code, itch.io, AUR, Debian sources, SourceForge. No browser version, fork or newer
version of Xawele or of Obrecht's programs was found. Xawele is still in the FreeBSD ports, without a maintainer. Many
independent Awale games exist online; none found is a port of these programs.

## Xawele

- Board 670 by 230 on a brown ground, holes as ovals, seeds as dots, a number when a hole has more than nine. Seeds are
  dropped one by one; a taken hole flashes. The second mouse button shows where a hole's last seed would fall.
- Six levels, 2 to 12 half-moves, deeper as seeds are captured (up to five more). Alpha-beta search.
- The computer's first move of a game is random (`lrand48`).
- Capture: 2 or 3 in the opponent's row, going backwards. When a move leaves the opponent without seeds, the mover's seeds
  go to the opponent. There is no rule against starving or against taking everything.
- No message announces the end of a game: the board empties and the two counters stand. To confirm by running it.
- One move of undo.

## The original under test

The three C files with the rules and the search compile with `gcc` under WSL without changes. At 6 half-moves the computer
won all of 200 games against random moves; 12 of them passed 500 turns, so a game can go round without ending.

The window was not run. The Tcl/Tk headers are not installed in WSL; Python on Windows has Tcl/Tk 8.6, which may run the
script with the four C commands supplied from outside. This was not tried.

## Obrecht's versions

The 2000 program is about 500 lines: numbers in labels, three levels. Its end test looks at an empty row only when the two
scores are equal. In 2,000 games against random moves, 44 (2.2%) reached an empty row with no end declared: the player
cannot move, or the computer chooses from no move. The 1999 text version has another rule: a move must reach the opponent's
row.

## What a port of Xawele involves

- Rules and search: about 500 lines of C, comparable move by move with the original.
- The window: the script's board, menus, status bar and rules windows.
- The highest levels search up to 17 half-moves; the search has to run without freezing the page.

## Choices for the maintainer

1. **Program.** Recommended: Xawele. Or Obrecht's 2000 version, smaller.
2. **End of a game** (Xawele). Recommended: the board as in the original, with a short line that says who won, as our
   addition. Or exactly as the original, with no message.
