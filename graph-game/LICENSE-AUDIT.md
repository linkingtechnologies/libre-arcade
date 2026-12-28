# Licence audit (2026-12-28)

## Evidence for the original's licence

- Each of the 17 `.java` files in the archive carries a GPL header with "either
  version 3 of the License, or (at your option) any later version". Checked
  file by file.
- `COPYING` in the archive is the full GPL version 3 text.
- The download page states that all the games on it are distributed "under GPL
  version 3 or later".

So the original, and the port of it, are **GPL-3.0-or-later**, on the
evidence of the upstream sources themselves.

## What is in this folder

| Content | Copyright | Licence | In the game as served |
|---|---|---|---|
| `reference/` (original archive and files, including the skin images) | Mikhail Kryshen | GPL-3.0-or-later | no |
| `public/src/graph.js`, `generator.js`, `ai.js`, `rules.js`, `match.js` | Mikhail Kryshen; port by Libre Arcade | GPL-3.0-or-later | yes |
| `public/index.html`, `style.css`, `src/app.js`, `src/i18n.js`, inline icon | Libre Arcade | GPL-3.0-or-later | yes |
| `public/title.png` (title lettering) | Mikhail Kryshen | GPL-3.0-or-later | yes |
| `scripts/`, `tools/`, `test/`, documents | Libre Arcade | GPL-3.0-or-later | no |
| `cover.png`, `cover.webp` | title lettering by Mikhail Kryshen; board from this port | GPL-3.0-or-later | no |
| `screenshots/` | pictures of this port | GPL-3.0-or-later | no |

`LICENSE`, `COPYING` and `public/LICENSE.txt` are byte-identical to the
archive's `COPYING`; a test checks it.

## Assets

The game uses one original image: `public/title.png`, the "Graph Game" lettering
cut out, at its own size, from the panel the original opened with
(`reference/graphg-1.1a/res/skins/default/0200about.gif`). The rest of that
panel and the other skin pictures are not used. Everything else is drawn with
SVG shapes and the fonts installed on the player's system, and there is no
sound.

The cover is not part of the game. Its title is the same lettering, enlarged
three times. "Libre Arcade" under the board is rendered from a Windows font into
the picture; no font file is distributed.

## Third-party code

- Nothing third-party is shipped with the game.
- `eslint`, `@eslint/js` and `globals` are development dependencies, installed
  by `npm install` and not redistributed here.
- The page asks `https://gc.zgo.at/count.js` (GoatCounter analytics), as every
  page of this collection does. It is loaded from the service, not
  distributed. The private ZIP made by `npm run package` leaves it out.

## Name

"Graph Game" is the author's own name for the program and is used as such. No
trademark register was searched.
