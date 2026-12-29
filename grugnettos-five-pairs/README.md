# Grugnetto's Five Pairs

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/grugnettos-five-pairs/public/index.html)**

Five in a row or five captured pairs, on a 19×19 board. A JavaScript port of
the rules and computer player of **Pente**, the Unix program William Shubert
wrote between 1994 and 2001, plus a small laboratory where it meets two modern
programs.

## Rules

- Players take turns placing one stone on a free intersection.
- Five or more in a row wins.
- Closing exactly two opposing stones between two of yours captures them. Five
  pairs win. Moving in between two stones loses nothing.
- The first stone goes in the centre; the first player's second stone goes
  outside the central 5×5 square.

## Levels

As in Grugnetto's Briscola, the player picks a skill level, from training to
master. Each game is played by one program of that level, without saying which;
the ⓘ button lists them, and "Advanced options" picks a specific one.

The AI lab, where two programs play each other, is a separate page
(`public/lab.html`) that the game does not link to.

## Players

| Player | Where it comes from | Checked against the original |
|---|---|---|
| Shubert, levels 1-6 | Pente 2.2.5, C, GPL-2.0-or-later | yes, move by move (levels 1-7) |
| Perceptron Pente | Rick Rutt, Pascal, MIT | no: source review only |
| Pente-AI, two evaluators | 0xfreed0m and others, Python, MIT | yes, moves and scores (depths 1-3) |

Perceptron Pente was trained on a 9×9 board and plays weakly here on 19×19.
Neither newer program knows the opening rule; an adapter moves their second
stone outside the square. Tournament results are in
[docs/lab-results.md](docs/lab-results.md).

## Running it

```sh
npm run dev      # serve public/
npm run check    # lint and tests
npm run bench    # round robin between the players
```

Modules and a Web Worker are used, so open it through a web server.

## Documents

- [PROVENANCE.md](PROVENANCE.md), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
- [SOFTWARE_ARCHAEOLOGY.md](SOFTWARE_ARCHAEOLOGY.md)
- [specs/port-map.md](specs/port-map.md)
- [docs/](docs/): the M0 audit and the audit of the other programs (in English)

The name *Pente* is a registered trademark; it appears here only to credit the
original program. This project is not connected with its owner.
