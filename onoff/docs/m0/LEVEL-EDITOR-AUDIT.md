# ONOFF: level editor audit

The editor is part of the historical game: it was written with five days
left, used by the authors to build the levels, and shipped in the
competition build as a title-menu entry ("we decided to include it as a
bonus with a day left before the deadline", post-mortem). It is treated here
as a feature to preserve, not an extra.

## Two editors, one code

| | In-game editor | Standalone `editor.html` |
|---|---|---|
| Reached by | title → EDITOR | opening `editor.html` |
| In the competition build | yes | no |
| Starts on | a fixed sample level (one bar, one spike strip) | level 1 of the 25 |
| Cycle levels (Left/Right) | reloads the one sample level, **discarding the edits** (code reading) | yes, all 25 (also discarding edits) |
| Play the level (G) | yes: reloads the game with `?level=` | navigates to `editor.html?level=`, which the editor ignores: no play |
| Back (Escape) | to the title | nothing (no game) |
| Help text | lists G and ESC | lists "<" and ">" for cycling (the code uses the arrow keys) |

Both are `src/editor.js` (`Editor` class) over `#editor`, an SVG with an
8-px red grid.

## Operations (verified in code; menu flow and export verified by probe)

| Operation | How | Notes |
|---|---|---|
| Move bar, spike, guy, goal | drag | deltas in SVG units; **no snapping** despite the grid |
| Resize bar | drag an edge or corner (3-px handles, 8 directions) | cursor shows the handle |
| Resize spike strip | drag along its axis only | drawing rounds to 16-px teeth |
| Toggle layer | double-click a bar or spike | |
| New bar | P | 48 × 48 at (0,0), light |
| New spike strip | hold S + U/D/L/R | 64 × 8 (up/down) or 8 × 64 (left/right) at (0,0), light |
| Remove | shift-click | **buggy, see below** |
| Help | H | toggles `#dialog`; also a close button |
| Export | G (to the URL and play), C (copy JSON to the clipboard; undocumented) | JSON = the level format of `levels.js` |
| Validation | none | any layout is accepted, including no floor or unreachable goal |
| Undo, save, load file | none | |

Supported types: bars, spikes in four directions, one guy, one goal. No
other entity exists in the engine.

## Serialisation

`JSON.stringify(editor)` calls `Editor.toJSON` → `[guy, goal, bars,
spikes]`, and each entity's own `toJSON`: rounded integers, `on` as `0`/`1`,
spike lengths rounded to multiples of 16 along the teeth. This is exactly
the format the game reads, both in `levels.js` and from `?level=`. Round
trip: a level exported by the editor and loaded by `?level=` plays at once
[measured]; booleans in hand-written levels become `0`/`1` after a round
trip (same behaviour, different text).

## Defects found

1. **Removal keeps the wrong items.** `addBar`/`addSpike` remove with
   `this.bars = this.bars.filter((other) => other === bar)`: the list keeps
   only the removed element. The drawing loses the element, but the export
   still contains it and loses all other bars (or spikes) present at that
   moment. [measured: after shift-clicking the sample's only bar away and
   adding two with P, the export contained the removed bar plus the two new
   ones]. Fix: `!==` in two places.
2. Standalone page: G does not play, help mentions "<" and ">".
3. Clipboard copy (C) needs a secure context (https or localhost) and is not
   in the help.
4. No snapping to the drawn grid (cosmetic, probably intended: the levels
   contain odd coordinates such as 371 or 263).

Whether to fix 1–3 is an owner decision (`RESTORATION-ROADMAP.md`, D3):
they break the editor's purpose without being part of play, which is the
collection's criterion for fixing an original bug, but fixing 1 means
editing an original file.

## Sharing and external services

None. Sharing is a URL with the level as JSON in the query string. There is
no server, upload, account or third-party service, so nothing is missing
today and the whole editor already works as a static site (verified over
local http with all three builds).

## Offline import and export (for M4)

Static and offline-compatible options that keep the original format:

- keep `?level=<JSON>` links exactly as they are (old links keep working);
- add "export to file" (download a `.json` with the same array) and "import
  from file" (file picker), both client-side;
- optionally keep a small list of the player's levels in `localStorage`;
- keep G and C working, and show the link so it can be copied by hand where
  the clipboard API is unavailable.

All of these sit outside `src/editor.js` and need no change to the engine.

## Can the complete editor run on a static site?

Yes. It needs a pointer device (mouse; on touch screens the original
handlers use `mousedown`/`mousemove`/`dblclick` only, so touch editing would
rely on the browser's mouse emulation, which does not provide drag; a
touch-friendly editor would be an addition, M4). Keyboard shortcuts need a
physical keyboard.
