# Archaeology of William Shubert's "Pente"

## The story in brief

Between 1994 and 2001 William (Bill) Shubert wrote a Pente for Unix and Linux:
X11, curses or plain-text interface, network play, a computer opponent, and text
in English, French (Eric Dupas) and Italian (Andrea Borgia). The `wmslib`
graphics library is his. In the help text he says he wrote the program to study
game algorithms and to learn X.

In 1996 Joey Hess brought it into Debian, where it still is.

## What was recovered

In `reference/`, unmodified:

- `upstream/`: the original sources 2.1.11, 2.2.1, 2.2.2 and **2.2.5**.
- `debian/`: the Debian changes and packaging, kept separate. The file
  `pente_2.2.5-13.debian.tar.xz` also contains the icon `pente.png` (LGPL-2.1),
  which must not be used in the game.

Checksums in `checksums.sha256`.

## Where they come from

| File | Origin |
|---|---|
| `*.orig.tar.gz`, `*.diff.gz`, `*.dsc`, `*.debian.tar.xz` | `https://snapshot.debian.org/file/<sha1>` |
| 2.2.1 (cross-check) | `archive.debian.org/debian/dists/slink/main/source/games/` |
| 2.2.5 (cross-check) | Wayback Machine, the author's site `igoweb.org/~wms/comp/pente/` |

Downloaded on 2026-12-29. The comparison with the author's site is described in
`upstream-history.md`. The original web page and its picture `pente.gif` were not
copied, because they have no licence.

## Documents

- `license-audit.md`: what can be used.
- `upstream-history.md`: versions, abandonment, existing copies.
- `web-port-research.md`: browser ports.
- `technical-analysis.md`: rules, interfaces, test runs.
- `ai-analysis.md`: the computer opponent and other AIs.
- `m0-report.md`: outcome.
