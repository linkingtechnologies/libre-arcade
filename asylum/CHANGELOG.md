# Changelog

## 1.0.0 (2026-12-09)

First release, in the collection's catalogue.

- Added *Asylum* by Andy Southgate (Acorn Archimedes, 1994), ported from its BBC BASIC V and ARM source. The game's
  files are the author's, unchanged (public domain, by his 2002 statement); the code is new (GPL-3.0-or-later).
- Checked against the shipped 1995 game running on an ARM2 interpreter: rendering, player, world and the whole
  zone flow, display flip by display flip, with the files the game writes byte-equal.
- The original's literal quirks are kept, each recorded in `specs/` and `docs/`.
- The sound is a reconstruction. The calls to the original's sound modules are checked, the sound itself is made in
  Web Audio from the author's voice and tune files and has not been compared with the original's.
- English and Italian page. The game's own text, in the author's English, can be shown in an Italian translation made
  for this port (not the author's, not reviewed by a native speaker); the game restarts in the other language.
- Settings, Id permit and high scores are kept in the browser.
- A Credits block on the page, with links to the author's fan site, the SDL port, Libre Arcade and its source.
- Visit counter (GoatCounter), as in every game here.
