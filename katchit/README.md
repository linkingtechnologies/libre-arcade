# Katchit

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/katchit/public/index.html)**

Pascal Georges's turn-based chase of 1999 for the KDE desktop, ported to the browser from its C++ source.

Reach the penguin at the top of the board. After each of your moves the enemies move. You can turn
neighbouring squares into water or land, or lay mines, and that takes no turn.

## Controls

| | Keyboard | Mouse and touch |
|---|---|---|
| move | 1 to 9, arrows, Home, End, Page Up, Page Down | tap a neighbouring square, or the pad on touch screens |
| show or hide the target | Space or + | Target button, or tap your own square |
| change action (water, land, mine) | Enter | action button, or tap the status strip |
| act on the target | 0 or Insert | Act button, or tap the targeted square again |
| new game | N | New game |

Difficulty, view size, board size and animation speed are under Options, as in the original's menu.

## How close it is to the original

The rules are compared with the original `game.cpp` and `katchit.cpp`, compiled with stand-ins for Qt and
KDE: 600 games, 172,961 states, levels up to 42, no difference. The pictures are the original files
converted to PNG. Drawing, scrolling and timing follow `board.cpp` by reading it; there is no running
original to compare them with.

What differs, on purpose:

- Mouse and touch controls, an Italian translation, and a new, shorter welcome and help.
- A message when you are walled in (water all around, no land left), offering a new game. The original just
  stays there.
- On a narrow screen the first view is 10×8 instead of 15×12.
- A new sound when a game is lost (the original's came from kreversi, author unknown).
- The quirks of the original are kept. See [specs/port-map.md](specs/port-map.md).

## Development

```sh
npm run dev     # serve public/ on port 8101
npm run check   # lint and tests
npm run art     # rebuild public/assets from reference/
```

To compare with the original again (Windows with `g++` in WSL):

```sh
wsl sh tools/oracle/build.sh /tmp/katchit-oracle
node tools/compare.mjs "wsl /tmp/katchit-oracle/oracle" 600 --record
```

## Licence

GPL-2.0-or-later, see [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The penguin is
Tux, by Larry Ewing (lewing@isc.tamu.edu), made with The GIMP.
