# Changelog

## 1.0.0

First version in Libre Arcade, made on 29 December 2026.

- Audited the sources and their rights (`docs/`); kept a filtered copy of
  XPat2 1.07 under `reference/`.
- Ported the engine and its 16 rule sets to JavaScript, with the original deal
  numbers, hints, undo and redo, and adjustable rules.
- Compared the port with the original C engine, action by action
  (`specs/port-map.md`).
- Added a new interface for desktop and phone, in English and Italian, with two
  CC0 card decks and a large-index face for small screens.

Differences from XPat2 1.07:

- Undoing a reshuffle in Midnight Oil and Blue Moon gives it back.
- A full stack in Calculation no longer accepts a fourteenth card.
- Adjusted rules that need more cards than the pack holds are refused.
