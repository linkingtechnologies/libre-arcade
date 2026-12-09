# ONOFF: third-party notices (draft for the restoration)

This is the notice set a restored ONOFF will have to ship. During M0 it is a
draft; the full licence texts are already preserved, unmodified, in
`reference/onoff/`.

## ONOFF

- Authors: Daniel Marino and Brad Dunbar, for js13kGames 2018.
- Source: https://github.com/starzonmyarmz/js13k-2018 (commit
  `cb1e2e4615af6195aeb0dade06c08738511dd3b6`; game code identical to
  `43db207f43576a1c4d7b8ef4976d3eb0326fbe6a`, the source of the submitted
  build).
- Licence: MIT. Full text:
  `reference/onoff/original-source/js13k-2018-cb1e2e4/LICENSE`
  ("Copyright (c) 2018 Daniel Marino and Brad Dunbar").
- Also declared: `"license": "ISC"` in the 2018 `package.json` (Brad Dunbar).
- Covers: game code, level editor, SVG art, typeface, levels, music and sound
  effects (note data), design files in `refs/`.

## TinyMusic

- Author: Kevin Ennis. https://github.com/kevincennis/TinyMusic
- Version: `dist/TinyMusic.js` at commit `ebc559c` (package 1.0.0), turned
  into an ES module by the ONOFF authors (UMD wrapper removed, `Note` and
  `Sequence` exported). No other change.
- Licence: MIT. Full text:
  `reference/onoff/provenance/tinymusic-ebc559c/LICENSE`
  ("Copyright (c) 2014 Kevin Ennis").
- Note: ONOFF's `src/tinymusic.js` carries no copyright line. The restoration
  must ship this notice alongside it.

## Not included

- Images linked from the post-mortem (imgur): not part of the licensed
  repository, not redistributed.
- The 2018 build toolchain (npm packages): not distributed and not needed.
