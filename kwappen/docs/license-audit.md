# KWappen 1.1.5: licence audit

Date: 2026-12-29.

## The grant

The headers of `kwappen.cpp`, `kwappen.h` and `main.cpp`:

> This program is free software; you can redistribute it and/or modify it under the terms of the GNU General Public License
> as published by the Free Software Foundation; either version 2 of the License, or (at your option) any later version.

Licence: **GPL-2.0-or-later**, read in the original files. New work derived from it can be distributed under GPL-3.0.

## Other statements

| Where | Text | Reading |
|---|---|---|
| `src/kwappen.lsm` | "Copying-policy: GPL" | No version; the headers are specific |
| Help menu (`topWA`) | "Written by Jens Schulz 2004 GPL2" | Short label; it does not withdraw "or later" |
| `main.cpp`, `KAboutData` | `License_GPL` | Consistent |
| GNU Free Software Directory | GPL version 2 or later | Secondary source, agrees |

## Matrix by component

| Component | Files | Licence | Used in the port |
|---|---|---|---|
| Program | `src/*.cpp`, `src/*.h` | GPL-2.0-or-later | Yes, translated |
| Menus, build list, catalogue entry | `kwappenui.rc`, `Makefile.am`, `kwappen.lsm`, `kwappen.desktop` | Part of the package | Reference only |
| English messages | inside the sources | GPL-2.0-or-later | In part, in `i18n.js` |
| Licence text | `COPYING` | Verbatim copying | The v3 text is used for the game |
| Manuals | `doc/` | GNU FDL | No, not copied |
| Translations | `po/` | Not examined | No, not copied |
| Build system | autotools files, `admin/` | Their own notices, not examined | No, not copied |
| Precompiled binary | `src/kwappen` | Not examined | No, never run |

## Pictures

A licence on a program does not settle what its pictures show.

| Files | Problem | In their place |
|---|---|---|
| `wappen.png`, 16 `.jpg` | Real arms of the German Länder: their use is restricted by rules about state symbols, apart from copyright | `public/src/arms.js` |
| `*-app-kwappen.png` | Same | `public/favicon.svg` |
| `background.jpg` | Shows the Enterprise of Star Trek, a third party's design | `public/img/background-1.svg` |
| `background_2.jpg` | Origin unknown | `public/img/background-2.svg` |

This is a cautious choice for this collection, not a legal opinion on what the author could do.

## The name

"KWappen" is the program's own name (K for KDE, *Wappen* is German for coats of arms). No trademark register was searched.
