# Credits

**Xawele (AWELE 1.0)**, an awele game for Unix, December 1995. Copyright © 1995 Jean-Paul Berroir.

```text
Copyright (c) 1995   Jean-Paul Berroir

Permission to use, copy, modify, and distribute this
software and its documentation for any purpose and without
fee is hereby granted, provided that the above copyright
notice appear in all copies and that both that copyright
notice and this permission notice appear in supporting
documentation.  No representations are made about the
suitability of this software for any purpose.  It is
provided "as is" without express or implied warranty.
```

The [Libre Arcade](https://github.com/linkingtechnologies/libre-arcade) project ported the game to the browser. The new code
of this version is GPL-3.0-or-later; the whole is distributed under the GNU General Public License, version 3 (see
[`LICENSE`](LICENSE)), with the notice above kept for the original.

## Changes from the original

- The C code and the Tcl/Tk script were translated to JavaScript, function by function.
- Added: a line under the window that says who won when all 48 seeds are taken. The original stops at the empty board.
- Added: Italian, keys 1-6 and U, touch (press and hold for the second button), the right button as well as the middle one,
  a layout for small screens, a help screen.
- Removed: "Quit".
- Clicks made while the seeds are moving are ignored; the original kept them for later.
- The rules windows are shown inside the page.
