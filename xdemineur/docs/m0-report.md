# XDémineur: M0 report

Date: 29 December 2026. No game code written, nothing published, no commit.

## Verdict

**GO**, as a JavaScript port of **2.1.1**, without the flood.

- Permissive HPND licence, GPLv3-compatible, on code and graphics.
- Authentic source: the author's site and Debian match byte for byte.
- The original builds and was run; the rules can be checked against the original.
- No web port found; upstream still since 1999.

The value is historical, not playful: it is a minesweeper with no variants of its
own, very similar to the Windows one. What sets it apart are its 27 years in
Debian, a win that requires all the flags and an opening given for free.

## Decisions for the owner

| | Question | Proposal |
|---|---|---|
| D1 | Debian fixes (false win, `-m` preserved)? | yes, documented in `port-map.md` |
| D2 | Original or new graphics? | original, with the resemblance to Windows stated |
| D3 | Flood? | excluded; possibly rewritten from scratch later |
| D4 | Phones: 30×16 does not fit. | 30×16 by default, smaller or rotated grid optional |
| D5 | Win with all the flags, timer from the start? | faithful to the original |

## Issues

1. **Graphical resemblance to the Microsoft game** (`license-audit.md`). Low
   risk; removed by redrawing the icons, at the expense of fidelity.
2. **Contribution of `tfs@st-andrews`** to the faces without a licence of its
   own: covered by the notice of the package distributed by the author.
3. **Flood** without a licence: it remains only inside the Debian archive kept in
   `reference/`. If one prefers not to redistribute it, remove
   `xdemineur_1.1-11.diff.gz` and keep its URL and checksum.
4. **Not abandoned in the strict sense**: the author still keeps the page. No
   remake of his own.
5. **Touch**: chord and flag need rethinking.

## Not done or not verified

- Versions 1.0 and 2.0 not recovered.
- Author and contributors not contacted.
- No pixel-by-pixel comparison with Microsoft's graphics, no trademark search.
- I did not build with `xmkmf`/Imake or try the Debian build with all the patches
  (only `endgame` was tried, on the engine).
- Timer pause with a covered window: only read in the code.

## Following effort

Small.

| Phase | Content |
|---|---|
| M1 | rules in JavaScript, glibc's `rand()`, tests against `demineur.c`, `specs/port-map.md` |
| M2 | drawing with the pixmaps, mouse, keyboard, touch, fit to the window, frame comparison |
| M3 | release documents, `PROVENANCE.md`, cover, card in the index |

For M1-M3 I estimate one or two hours of my work, with a wide margin of
uncertainty. Decisions D1-D5 and the trials on a real phone remain yours.

## Delivered

- `reference/`: 9 original files and `SHA256SUMS`.
- `.gitattributes`: `reference/** -text`, so that the bytes are not altered.
- `docs/`: this report, the other five documents and the screenshots in `img/`.
