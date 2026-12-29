# XDémineur: licence audit

29 December 2026. A technical reading of the sources, not legal advice.

## The original licence

Identical in 1.1 (© 1993), 2.0, 2.1 and 2.1.1 (© 1993-1999 Marc Baudoin):

> Permission to use, copy, modify, and distribute this software and its
> documentation for any purpose and without fee is hereby granted, provided
> that the above copyright notice appear in all copies and that both that
> copyright notice and this permission notice appear in supporting
> documentation. The author makes no representations about the suitability of
> this software for any purpose. It is provided "as is" without express or
> implied warranty.

- It belongs to the **HPND** family (Historical Permission Notice and
  Disclaimer). The
  [FSF list](https://www.gnu.org/licenses/license-list.html#HPND) calls it free,
  permissive and GPL-compatible.
- The text does not match an SPDX identifier exactly (it lacks the clause on the
  use of the name found in `HPND`, and does not mention selling as
  `HPND-sell-variant` does). In a port it must be reproduced in full, for example
  as `LicenseRef-xdemineur`.
- "without fee" qualifies the permission granted: it does not forbid
  distribution. Debian publishes it in `main`.
- Obligations: keep copyright and notice in all copies and in the documentation.
  New code may be GPL-3.0; the original parts stay under their notice.

## Contributions

| Author | What | Where | Explicit licence | Outcome |
|---|---|---|---|---|
| Marc Baudoin | game, graphics, man page | all versions | yes | usable |
| `tfs@st-andrews.ac.uk` | changes to the faces and the window icon | 2.1 and 2.1.1 (`ChangeLog`, 7 Feb. 1998) | no, included by the author in the package with his own notice | usable with a minimal reservation, to be credited |
| Toni Giorgino | flood | only Debian patches 1.1-5 … 1.1-11 | **no** | **not to be reused** |
| Mark Baker | X resources, `-flags` and `-o` options, 1.1 packaging | Debian patch | only for `debian/rules` | not needed: do not start from that patch |
| Ralf Treinen | false win, minimum grid, UTF-8, LDFLAGS, gcc14 | Debian 2.1.1 patches | not declared separately (`debian/copyright` has only `Files: *`) | fixes of a few lines: rewrite the behaviour, give credit |
| Per von Zweigbergk | keeps the number of mines | Debian patch `optionmines` | no | as above |

### Flood

- Author established: the patch's man page says "The \"flood\" algorithm has been
  implemented by Toni Giorgino"; the Debian changelog and the 1.1
  `debian/copyright` confirm it.
- It never went upstream: no 2.x file contains it.
- It has no notice of its own. It was distributed in Debian `main` as part of the
  package, but the GPLv3 compatibility of those lines is **not demonstrated**.
- Recommendation: exclude it. If wanted, it must be written from scratch starting
  from the rule alone (if the unknown squares equal the remaining mines, flag
  them; if no mines remain, uncover), without transcribing the code. The rule is
  elementary, but whoever carried out this audit has read the patch.

## Assets

- No graphics file has a header of its own: `pixmaps/*.xpm` (31),
  `xdemineur.xbm`, the `bitmaps/` of 1.1. The package notice applies.
- No sound, font or level.
- The icon `debian/xdemineur-icon.xpm` (internal name `mini-bomb_xpm`) has an
  unestablished origin: do not use it.
- **Resemblance to Windows Minesweeper.** Red segmented digits, a yellow face with
  sunglasses on winning, the number colours, a mine on a red background: the look
  follows that of the Microsoft game (the Debian description says so: "the most
  similar to the Windows one in terms of look and feel"). The mechanics are not a
  problem; the look is a low but real risk, and I did not compare the pixels with
  Microsoft's.

## Name

"XDémineur" is the name of the project. I did not do a trademark search.

## Conclusion

The code and graphics of 2.1.1 are reusable and compatible with a GPLv3
distribution. The only element not verifiably freed is the flood, which is not
part of the original.
