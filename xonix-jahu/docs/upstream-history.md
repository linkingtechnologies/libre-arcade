# Xonix-Jahu: upstream history

Date of research: 2026-12-29.

## Author

Jan Hubicka (JAHUSOFT), Tábor, Czech Republic. The only upstream author named
in any file. The same author wrote Koules; their page at
<http://www.ucw.cz/~hubicka/> lists later free software projects.

## Timeline of the original game

| Date | Event | Source |
|---|---|---|
| 1991 (V1.0, 7.8.1991) | First version, on HP-UX, K&R C | `xonix.c` header, README ("5 years ago") |
| 1993 | Date printed by the program and on the title screen; icon file dated June 1993 | source, archive listing |
| 29 June 1995 | V1.1, revised and ported to Linux | `xonix.c` header |
| 29 July 1995 | Linux Software Map entry (says version 1.0, file `xonix.tgz`) | `xonix.lsm` in a 1996 tsx-11 snapshot |
| 31 July 1995 | Dates of the files in the surviving 1.1 archive | tar listing |
| 1996 | Homepage copyright | homepage |
| 30 December 1998 | Date of `xonix1.1.tar.gz` on the author's server, still online | HTTP `Last-Modified` |

**Last upstream release: 1.1, 1995. Last upstream development found: July
1995.** The homepage says the bugs are too hard to correct, and the Czech page
says the author no longer wants to fix them.

The first publication of the Linux version is 1995. No evidence was found that
the 1991 HP-UX version was published.

## Debian packaging (not upstream development)

| Version | Date | Who |
|---|---|---|
| 1.1-1 to 1.1-10 | 1996 to September 1999 | Joey Hess (1.1-9: warning fixes and window hints from a patch by Marcelo E. Magallón) |
| 1.1-11 to 1.1-15 | October 2000 to November 2001 | Robert van der Meulen (1.1-13.1: non-maintainer upload by Roland Mas) |
| orphaned | April 2003, bug 188169 | Martin Michlmayr for the maintainer |
| 1.1-16 | October 2003 | Andrew Pollock, Debian QA |
| removed | 25 January 2004, "Orphaned for 9 months. No revdeps" | ftpmaster |

All these versions package the same upstream 1.1.

## Later forks

- [Sanqui/jahusoft-xonix](https://github.com/Sanqui/jahusoft-xonix): the
  author's archive plus two commits (December 2021) so it compiles and runs on
  a modern Linux. It calls this V1.2, hard-codes arrow key codes and moves the
  level change out of the signal handler. Not active since, no forks. It is a
  native X11 program, not a web port.

No other fork was found on GitHub, GitLab or SourceForge.

## Wayback Machine search (2026-12-29, after M0)

The CDX index answered on a later try. What it shows:

- **The author's archive.** The capture of
  `www.ucw.cz/~hubicka/xonix/packages/xonix1.1.tar.gz` of 20 June 2014 has the
  same SHA-1 as the stored file.
- **The "1.0" on sunsite.** The capture of
  `ibiblio.org/pub/Linux/games/arcade/xonix-1.0.tgz` of 6 May 2001 also has the
  same SHA-1: the file announced as 1.0 is, byte for byte, the 1.1 archive.
- **Its LSM entry**, `xonix-1.0.lsm` in the same folder: version 1.0, entered
  11 January 1996, 28,312 bytes, "Copying-policy: GPL / All rights reserved by
  the author", goal 75%.
- **The author's XONIX page**, first captured in February 1999 at
  `www.paru.cas.cz/~hubicka/xonix/`, later at `www.ucw.cz`. It offers only
  `xonix1.1.tar.gz`, dates the game to 1991 and gives the goal as 70%. No other
  download and no licence statement: nothing that changes the audit. The Czech
  and English texts read in the captures say the same as each other.

Captures were compared by the digests of the index and the pages were read
there; no file was added to `reference/`.

## What was not recovered

- The HP-UX version of 1991. No capture found mentions a download of it.
- The `xonix.tgz` of 29 KB that the LSM entries list on tsx-11. No capture was
  found there. It may well be the same file under another name, but that is not
  proven.
- The Debian 1.1-16 files (removed before snapshot.debian.org begins). Not
  searched in the Wayback Machine.
