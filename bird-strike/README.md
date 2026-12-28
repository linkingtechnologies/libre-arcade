# Bird Strike

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/bird-strike/public/index.html)**

Andrew Frigaard's BBC Micro game (Firebird Software, 1984), ported to JavaScript from the source its author released in 2021
(<https://github.com/qurm/BirdStrike>, GPL-3.0-only).

- The game logic, variables, screen memory and `SOUND` calls are compared with the original 6502 code, frame by frame.
- One change: at most 11 bombs. The original writes past its bomb list from level 12 and crashes in level 22.
- The sound, the font, the line drawing and the teletext page are reconstructions.

## Commands

`npm run dev`, `npm run build`, `npm start`, `npm test` (a few minutes), `npm run lint`, `npm run check`.

See [`STORY.md`](STORY.md), [`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md), [`PROVENANCE.md`](PROVENANCE.md), [`specs/port-map.md`](specs/port-map.md) and [`docs/m0/M0-REPORT.md`](docs/m0/M0-REPORT.md).


