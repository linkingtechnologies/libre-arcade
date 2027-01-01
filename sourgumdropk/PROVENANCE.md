# Provenance

## The original

- SourGumdropK 2.10, dated 2011-05-19, by Rod Gerstad. Header of the program: `Copyright (C) 2008-2011 Rod Gerstad`.
- Download: `SourGumdropK.zip`, 74,652 bytes, SHA-256 `70288e03e8c4b12686cf0d758493814859ad4a42ef1815002fe43f924ed2f2df`, from the
  [Wayback Machine copy of 2012-03-04](https://web.archive.org/web/20120304144659id_/http://sourgumdrop.org.uk/pad/SourGumdropK.zip)
  of the author's site, fetched on 2026-12-30. The site no longer answers.
- Kept unchanged in `reference/`, with checksums in `reference/SHA256SUMS`.

## Licence

GPL version 2 or later. The evidence is the program's own About text: "either version 2 of the License, or (at your option)
any later version". The description file says GPL for distribution and end users, although its "program type" field says
Freeware. The archive has no `COPYING` file. The 200 puzzles and the icon are part of the same distribution; the files do not
say how the puzzles were made.

## Abandonment

On 2026-12-30: web, GitHub repository and code search, itch.io search, AUR, Debian sources and SourceForge. No browser
version, port, fork or newer version was found.

## What is distributed

- `public/src/original.js`: the program's model, solver, hints and window code, translated by `tools/transpile.py`.
- `public/icon.png`: the original icon.
- Everything else in `public/` is new: the helpers for what Python does differently (`py.js`), the replacement of Tkinter
  (`tk.js`), the start-up and the file handling (`program.js`), the drawing (`view.js`, `main.js`), the Italian texts and the
  page.
