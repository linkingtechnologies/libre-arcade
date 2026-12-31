# Third-party material

| Material | Where | Authors | Terms |
|---|---|---|---|
| The rules, the computer player and the drawing of the board (translated) | `public/src/rules.js`, `engine.js`, `computer.js`, `draw.js` | Alexander Söderlund, Alexander Dolgunin | ISC |
| The 18 rule files | `public/data/rules/` | Alexander Söderlund and, for the `recon_*` files, Damian Walker | ISC |
| The pictures of pieces and squares | `public/pictures/`, screenshots | Alexander Söderlund and contributors | ISC |
| The original files | `reference/` | all of the above | ISC |

The notice, also in [`public/LICENSE-ISC.txt`](public/LICENSE-ISC.txt):

```text
Copyright © 2013-2014 Alexander Söderlund (Sweden),
2013-2014 Alexander Dolgunin (Russia),
2014 Damian Walker (United Kingdom)

Permission to use, copy, modify, and distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

The new code (the page and its tools) is GPL-3.0-or-later, see [`LICENSE`](LICENSE). The icon and the cover (`cover.png`, `cover.webp`, drawn by `covers-tool/`)
are new drawings in the colours of the original pictures. No font is
distributed: the letters are those of the fonts of the device. ESLint is a development dependency only. The comparison
builds the original with `gcc` and runs it on a virtual X display; neither is distributed.
