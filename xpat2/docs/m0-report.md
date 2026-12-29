# XPat2: M0 report

Date: 2026-12-29. Scope: recovery, rights, history, web ports, variants,
architecture. No game was written, nothing was published or committed.

## Verdict

**GO, for a limited scope.**

GO covers preserving the source and reusing the C code of the engine, rules,
hints, replay and deal generator as a base for original GPL-3.0 work. That code
is GPL-2.0-or-later by the upstream statement, so it can be distributed under
GPL-3.0.

GO does **not** cover the material below. Its rights are missing or unclear, so
it is left out of the filtered reference tree and must not be reused:

- the Motif interface (27 files point to a `COPYRIGHT.motif` that no archive holds);
- all card backs, the card background, the joker, the extra rank and suit bitmaps, `french.cards`, `small.cards`;
- the toolbar icons and the sounds.

Court cards, rank and suit bitmaps inherited from Spider are redistributable
(Sun/NCD permissive notice), but Don Woods's note says the images are "loosely
based on scanned-in images". New work should use CC0 decks anyway.

Details: [license-audit.md](license-audit.md), [asset-inventory.md](asset-inventory.md).

## Main findings

1. Upstream 1.07 (November 2000) is the last and most complete release. The
   ibiblio copy and Debian's `orig` tarball are byte for byte identical.
2. There are **16 rule sets**, not the 14 that the BSD ports announce. 1.04 had
   14; Blue Moon and Oonsoo came later.
3. No web port of XPat2 was found.
4. There is **no solver** and **no dead-position detection**.
5. The hint system is a one-move heuristic. It never suggests a move to a free
   cell, and suggests filling an empty column only in some games.
6. Defects seen in the original: a stack overflow that crashes the program on Save (fixed by Debian),
   an assertion on loading a Midnight Oil or Blue Moon game after a reshuffle
   (not fixed), and a Spider hint bonus that can never apply.

## What was run, and what was not

- The engine was compiled in WSL Debian 12 with a harness of our own and empty
  interface stubs, without network access. 16 variants, 1,000 deals each.
- **The original program was built from the untouched 1.07 archive and run** on
  a virtual X screen (Athena interface). All 16 variants start. For seed 1, the
  cards compared by eye on several games match the engine's deal. Hint,
  left-click move, dealing, undo, redo, help, save and reload were tried on
  Klondike; a redeal, save and reload on Midnight Oil.
- As released, **the program crashes when Save is pressed**. With the one-line
  buffer fix it saves and reloads Klondike to the same position.
- Not tried: playing a game to the end, dragging, the rule and card menus, key
  bindings other than deal, sound, the Qt, Xlib, XView and Motif interfaces.

## Effort for later work

These are estimates of my own working time, without your review or tests on
real devices. They rest on source size (about 4,900 lines of engine C, 2,000 of
them rules), not on a trial.

| Work | Estimate |
| --- | --- |
| Engine recovery in JavaScript (state, moves, undo, replay, deals) | 1–2 h |
| Rule analysis and porting of the 16 variants, checked against the C engine | 2–3 h |
| Hint study: port as is, then decide whether to improve | 0.5–1 h |
| Asset handling (CC0 decks, 16 layouts, desktop and mobile) | 2–3 h |
| Later original work (new game, IT/EN interface, solver) | 4–10 h, depends on scope |
| Testing (oracle comparison, browsers) | 2–3 h |

## Decisions for the owner

1. **What to build, if anything.** A port of XPat2's collection, or an original
   card game that borrows its ideas. The brief forbids starting either in M0.
2. **The untouched archives.** They sit in `reference/originals/`, which is
   git-ignored because they contain the excluded material. Publishing them
   would redistribute it (Debian does, we have not cleared it).

## Documents

[archaeology.md](archaeology.md) · [upstream-history.md](upstream-history.md) ·
[license-audit.md](license-audit.md) · [asset-inventory.md](asset-inventory.md) ·
[web-port-research.md](web-port-research.md) · [game-variants.md](game-variants.md) ·
[algorithms.md](algorithms.md) · [technical-analysis.md](technical-analysis.md) ·
[checksums.sha256](checksums.sha256)
