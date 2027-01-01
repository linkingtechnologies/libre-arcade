# Credits

**SourGumdropK 2.10**, a Kakuro puzzle game. Copyright © 2008–2011 Rod Gerstad. Home page at the time:
<http://sourgumdrop.org.uk> (no longer online).

SourGumdropK is free software under the GNU General Public License, version 2 or (at your option) any later version. It
comes without any warranty. The program, its 200 puzzles and its icon are the original ones.

The [Libre Arcade](https://github.com/linkingtechnologies/libre-arcade) project ported the game to the browser. The new code
of this version is GPL-3.0-or-later; the whole is distributed under the GNU General Public License, version 3 (see
[`LICENSE`](../LICENSE) in the game folder).

## Changes from the original

- The program was translated from Python to JavaScript by a script, function by function; a small replacement of Tkinter
  draws its windows in the page.
- Removed from the File menu: the appearance settings ("Configure"), "Uninstall" and "Quit".
- "Read puzzle" takes a file chosen in the browser, "Save puzzle" downloads one. Nothing else is kept between visits
  except the chosen language.
- Added: Italian, keyboard, touch with large digit buttons, a layout for small screens, a help screen.
- Where the original closes itself with an error (some damaged puzzle files), the page says so and starts again.
