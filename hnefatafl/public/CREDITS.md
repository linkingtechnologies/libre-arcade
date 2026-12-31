# Credits

**Hnefatafl**, the Norse board game, 2013-2014.

- Alexander Söderlund (Sweden): the program.
- Alexander Dolgunin (Russia): work on the computer player and on the rules.
- Damian Walker (United Kingdom): the reconstructed rule sets (those listed under his name) and rule expertise.

The original is at <https://gitlab.com/soderlund/hnefatafl> and <https://hnefatafl.se>.

Its licence, ISC, is in [`LICENSE-ISC.txt`](LICENSE-ISC.txt).

The [Libre Arcade](https://github.com/linkingtechnologies/libre-arcade) project ported the game to the browser. The new code
of this version is GPL-3.0-or-later (see [`LICENSE`](LICENSE)); what comes from the original keeps its ISC notice.

## Changes from the original

- The C code of the rules, the computer player and the drawing of the board was translated to JavaScript.
- The rule files are the original ones. The pictures are the original 50-pixel ones, shrunk or stretched to the screen; the
  original used 20 to 50 pixels according to the board.
- The console under the board is replaced by menus and buttons. The page says in words whose turn it is and how a game
  ended, and sums up the rules of the chosen game.
- Added: Italian, keys, touch (press and hold for the second button), a layout for small screens, a help screen.
- The computer offers levels 1 to 3, and 4 on boards up to 9×9; the original takes any depth and starts at 3. On the 19×19
  boards the page starts at level 2.
- Removed: saving and loading games, the text interface, the Swedish language, the beep on a wrong click (the page says
  what is wrong instead).
