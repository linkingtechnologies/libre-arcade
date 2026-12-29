# Twin Distress

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/twin-distress/public/index.html)**

Twin Distress 1.1.0 by Keith Frampton (2003-2004), a C/SDL puzzle game, ported to the browser.

The board has 100 blocks of ten colours. Remove them two at a time, both of the same colour, before the clock runs out. Except on
Kids, a path through empty cells must join the two, with a limited number of turns. Six skill levels, with or without gravity.

| Skill | Rule |
|---|---|
| Kids | Any two blocks of one colour |
| Easy | A path with at most three turns |
| Normal | At most two turns |
| Hard | As Normal; a wrong move costs points and time and puts two blocks back |
| Very Hard | As Hard; the colours are shuffled every 15 to 20 seconds |
| Insane | As Very Hard; each block asks for the left or the right button |

The page is in English and Italian: it follows the browser's language and has a button to change it.

## Controls

Mouse, touch or keyboard (arrows and Enter; on Insane, Z is left and X is right). On a touch screen Insane shows two buttons, L and R,
that say which mouse button a tap stands for. `Y` or the Symbols button draws a different shape on each colour.

## Run it

```sh
npm install
npm run dev      # serves public/ on port 8080
npm run check    # lint and tests
npm run compare  # compares the rules with the original C program (needs gcc, or WSL)
node tools/pixels.mjs  # compares the screens with the original (also needs Edge or Chrome)
```

`public/` is the game and needs no build.

## Differences from the original

- No music. The sounds are new: the originals have an unclear licence and are not distributed.
- Easy always allows three turns. In the original it drops to two when the skill level is restored from the options file.
- After a wrong move during a path animation the original can read outside its board. This is not reproduced.
- Added: an Italian translation, touch and keyboard play, L/R buttons, colour symbols, two layouts for narrow screens, a pause when the tab is hidden.
- The menu's "Exit" is a link to Libre Arcade. Music, pause mode, display mode and "remember options" are not in the menus (options
  are always remembered), and help and high scores are web dialogs.
- High scores are kept in the browser.

## Documents

[Provenance](PROVENANCE.md), [archaeology](docs/archaeology.md), [licence audit](docs/license-audit.md),
[technical analysis](docs/technical-analysis.md), [upstream history](docs/upstream-history.md),
[web port research](docs/web-port-research.md), [port map](specs/port-map.md).

## Licence

GNU GPL version 2 or later, as the original. See [PROVENANCE.md](PROVENANCE.md) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
for what is known, and not known, about the pictures.
