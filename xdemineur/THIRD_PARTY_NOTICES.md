# Third-party material

| Material | Where | Author | Terms |
|---|---|---|---|
| xdemineur 2.1.1: rules, window drawing, mouse handling | `public/src/demineur.js`, `public/src/view.js` (translations) | Copyright © 1993-1999 Marc Baudoin | the notice below; translation GPL-3.0-or-later |
| The pixmaps (faces, digits, squares, mines, flags) | `public/src/pixmaps.js`, `public/favicon.svg`, `screenshots/`, covers | Marc Baudoin; the faces include changes by tfs@st-andrews.ac.uk | the notice below |
| Original sources, 2.1.1 extracted and as released; 1.1 | `reference/` | Marc Baudoin | the notice below |
| Debian packaging of 1.1 and 2.1.1, including Toni Giorgino's "flood" in 1.1 | `reference/` (unchanged archives) | Debian maintainers and contributors | as stated inside; the flood carries no licence grant and is not ported |
| Debian patches `endgame`, `optionmines`, `minimal-size`, used to build the oracle | `tools/oracle/` | Ralf Treinen, Per von Zweigbergk | as part of the Debian package; no separate notice |

`public/src/rand.js` is our own implementation of the random number generator of the GNU C library. ESLint is a development
dependency only. XDémineur looks much like the Minesweeper of Microsoft Windows; the artwork here is the original program's, and
nothing from Microsoft is included.

## The original notice

> Copyright © 1993-1999 Marc Baudoin <babafou@babafou.eu.org>
>
> Permission to use, copy, modify, and distribute this software and its documentation for any purpose and without fee is hereby
> granted, provided that the above copyright notice appear in all copies and that both that copyright notice and this permission
> notice appear in supporting documentation. The author makes no representations about the suitability of this software for any
> purpose. It is provided "as is" without express or implied warranty.
