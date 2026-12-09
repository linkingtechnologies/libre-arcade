# Asylum

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/asylum/public/index.html)**

*Asylum* (Andy Southgate, Acorn Archimedes, 1994), a port of the original BBC BASIC V and ARM assembler source to
JavaScript. Three zones of a mind (the Ego, the Psyche, the Id), each a maze of screens full of aliens, bombs and
weapons; the keys are the original's. The story of the recovery is in [`STORY.md`](STORY.md) and
[`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md); where everything comes from is in [`PROVENANCE.md`](PROVENANCE.md) and
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

**Status: ready for release in the collection, waiting for the owner's approval.** The shipped 1995 GameCode runs on an ARM2 interpreter as the
reference for the port (M2b). The browser now plays the whole run: the prelude, the options (controls, tuning, zone choice,
the Id permit), a game in each zone with its neurons, the pause menu, lives, game over and the high scores, kept in the
browser. Each routine of the player and the world was compared with the shipped one on the same state (46,000+ and 52,000+
comparisons, 0 differing), and the whole flow replays against the original from the same key presses: 13 scenarios, 13,294
display flips, the picture and state equal on every one, and the files written byte-equal. The sound (M6) is a reconstruction: the calls the game makes to its sound modules (Stasis, BodgeMusic and the RISC OS sound calls) are
compared with the original's, call for call, in 13 scenarios; the sound itself is made in Web Audio from the original's voice and
tune files and is compared with nothing (the modules are ARM code with no source, and there is no RISC OS here), so it can only be judged by ear. The game's own text is the author's English, with an Italian translation made for this port as a switchable layer (not the author's, not reviewed by a native speaker); the page around it is in English and Italian. M7 starts on the owner's go-ahead. A

`npm run dev` serves the game at http://localhost:8098/ (as in the original: Z left, X right, the apostrophe key up, / down,
Return fires; the digits choose in the menus; the arrow keys act as the controls you have set; Escape leaves). `npm test` runs the tests, `node tools/m2/parity.mjs` the full
rendering comparison with the original, `node tools/m3/player-parity.mjs` the player comparison and
`node tools/m3/physics-fixture.mjs` the physics fixtures, `node tools/m4/world-parity.mjs` the world comparison and
`node tools/m4/world-fixture.mjs` the whole-frame fixtures, `node tools/m5/flow-fixture.mjs` the zone flow against the original.

- `docs/m0/`: the audit of what was recovered and under which terms (`HISTORICAL-PROVENANCE.md`, `LICENSE-AUDIT.md`,
  `THIRD_PARTY_NOTICES.md`, `ASYLUM-II-PRELIMINARY-AUDIT.md`), the format specification, and the inventories and manifest
  that the tools and tests read (`SOURCE-MANIFEST.json` and the CSV files)
- `specs/port-map.md`: every D2 routine and label, the JS module it goes to, and its SDL counterpart
- `reference/`: the recovered archives, frozen. The two Acorn distributions are kept locally only (see `.gitignore`)
- `tools/m0/`, `tools/m1/`: the archaeology tools (M1: a D2 assembler and comparison, the index and random-site
  tools), and the SDL 0.3.2 reference harness; `tools/m2b/`: the ARM2 oracle (`node --test tools/m2b/test/*.test.mjs`,
  `node tools/m2b/run-all.mjs`)
- `public/`: the game as it is being built (`public/data/`: the shipped files, unchanged; `public/src/engine/`: the
  port); `tools/m2/`: the data copy and the rendering parity harness; `tools/m3/`: the player parity harness and the physics fixtures; `tools/m4/`: the world parity harness and fixtures; `tools/m5/`: the zone flow fixture and the Blitz_Wait and clear-window probes
- `evidence/m0/`, `evidence/m1/`, `evidence/m2b/`, `evidence/m2/`, `evidence/m3/`, `evidence/m4/`, `evidence/m5/`, `evidence/m6/`: archive listings, decoded inventories, frames and traces from
  the reference builds, the D2-against-GameCode comparison, the oracle runs

## Licence

The original game, source and assets were placed in the public domain by Andy Southgate in 2002 (statement in
`AsylumSrc/ReadMe` of `reference/original-source/asylumsrc.zip`). This collection's own files here (code, tools
and documents) are GPL-3.0-or-later (`LICENSE`). The game files in `public/data/` are those public-domain files, unchanged
(not CC0, not relicensed). SDL Asylum 0.3.2 (`reference/sdl-0.3.2/`) is Hugh Robinson's GPL v3 port.
See `docs/m0/LICENSE-AUDIT.md` and `docs/m0/THIRD_PARTY_NOTICES.md`.
