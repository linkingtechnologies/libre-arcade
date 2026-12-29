# Third-party material

| Material | Where | Author | Terms |
|---|---|---|---|
| XONIX 1.1: game logic, drawing, title logo, ball shading, colours | `public/src/xonix.js`, `public/src/logo.js` | Copyright (c) 1991-1995 Jan Hubicka (JAHUSOFT) | GPL-2.0-or-later |
| Original sources and Debian packaging | `reference/` | Jan Hubicka; Debian maintainers | GPL-2.0-or-later, except as below |
| GIF loader inside the archives in `reference/` | `xgifload.c`, `xgif.h` | P. J. Naughton; John Bradley | Naughton's notice is permissive; Bradley's parts have no licence grant |
| X11 `10x20` bitmap font | `public/src/font10x20.js` | X11 distribution | Public domain |

`public/src/glibc-random.js` is our own implementation of the random number generator of the GNU C library, written so that the
port draws the same numbers as the original. ESLint is a development dependency only.
