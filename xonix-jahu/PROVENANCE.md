# Provenance

- Original: XONIX 1.1 by Jan Hubicka (JAHUSOFT), 29 June 1995; first written in 1991 on HP-UX.
- `reference/upstream-author/xonix1.1.tar.gz`: the archive still on the author's server
  (<http://www.ucw.cz/~hubicka/xonix/packages/xonix1.1.tar.gz>), unchanged.
- `reference/debian/`: Debian's `orig` archive (its ten files are identical to the author's) and the packaging of 1.1-9, 1.1-10
  and 1.1-15, unchanged. Checksums: `docs/checksums.sha256`.
- Licence: **GPL-2.0-or-later**, read in the author's own `README`, section `COPYING` ("either version 2 of the License, or (at
  your option) any later version"). Details: `docs/license-audit.md`.
- Behaviour baseline: the author's `xonix.c`. Three `exit ()` calls get an argument so that it compiles today. Where the C can
  read an uninitialised variable, both sides use 0, as Debian's fix does.
- Colours: the author's `Xonix.ad`.
- Not ported: `xgifload.c` and `xgif.h`, the GIF loader. `xgif.h` and John Bradley's changes in `xgifload.c` carry no licence
  grant. They remain inside the unchanged archives in `reference/`, by the decision of the collection's owner.
- Font: the X11 `10x20` bitmap font, "Public domain font. Share and enjoy.", converted by `tools/make-font.py`.
- The author was not contacted.
