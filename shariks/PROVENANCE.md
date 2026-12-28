# Provenance

| Layer | Source | Revision | Licence | Treatment |
|---|---|---|---|---|
| Game rules, physics, menu, drawing | Shariks by Mikhail Kryshen | 0.3.0 | GPL-3.0-or-later | Preserved in `reference/`; ported to `public/src/` |
| Pictures (11 sprites, 1 background) | same source, `res/skins/default/` | 0.3.0 | GPL-3.0-or-later (project-wide statement) | Copied byte for byte to `public/assets/` |
| Browser shell, tests, tools | this repository | | GPL-3.0-or-later | New |

## The source

- Origin: <https://www.games1729.com/archive/shariks-0.3.0-src.tar.gz>
- Kept as `reference/shariks-0.3.0-src.tar.gz` (145,161 bytes, SHA-256
  `0805ee5f7b399e439c5b07ad882930673a2e747e12b2616eb0f886ef2745cc70`) and
  unpacked beside it.
- `.hg_archival.txt`: node `25ef3f33b145d6065fb309d8607814957e3e38b2`, one
  changeset after the tag `v0.3.0`.
- The archive page lists the game among "old games that are no longer
  developed". That is the author's own statement, read on 27 December 2026.

## Licence evidence

- **Code:** every Java file under `src/` carries a header allowing version 3
  "or (at your option) any later version" (read in the files themselves).
  `res/ResourceBuilder.java`, used only by the oracle, is GPL-2.0-or-later.
- **Pictures:** no file carries its own notice. The evidence is the archive
  page's statement: "All games on this page are open-source and free software
  distributed under GPL version 3 or later." It says nothing specific about
  artwork, and no separate artist is credited anywhere in the archive.

## Not ported

- `Applet.java`: the Java plug-in wrapper.
- `ResourceLoader.java`, `ResourceBuilder.java`: the packing of pictures into
  one file. The page loads the pictures directly.
- The loading progress messages, and the commented-out save and load code.
