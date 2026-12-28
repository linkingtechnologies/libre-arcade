# Graph Game

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/graph-game/public/index.html)**

The Shannon switching game by Mikhail Kryshen, ported from Java to the
browser. Two points of a random network are marked A and B. One player takes
links for good and tries to join them; the other removes links and tries to
cut them apart.

The network generator and the computer player are ports of the original code.
Given the same random numbers they produce the same boards and the same moves
as the Java classes of version 1.1a.

## Playing

- **Against the computer:** the computer joins and moves first, you cut. This
  is the only computer pairing the original settings allow.
- **Two players:** on the same device, taking turns.
- **Board:** five positions, the original's. Sparse boards are hard for the
  player who joins, dense boards for the player who cuts.
- Mouse: the nearest link lights up, click to play it. Touch: tap once to see
  the choice, tap again or press the button to confirm. Keyboard: arrows
  choose, Enter plays.
- Italian and English.

`public/index.html` runs as it is, also opened from disk without a network.

## Commands

| Command | Does |
|---|---|
| `npm run dev` | serves `public/` on port 8098 |
| `npm run build` | copies `public/` to `game/` |
| `npm start` | builds and serves `game/` |
| `npm test` | tests, including a replay of the original's recorded output |
| `npm run lint` / `npm run check` | ESLint / lint and tests |
| `npm run oracle` | full comparison with the Java original (JDK 11 or newer) |
| `npm run browser-check` | plays the game in headless Edge or Chrome |
| `npm run package` | writes `MANIFEST.sha256` and the private ZIP in `dist/` |

## Documents

- [SOURCE-PROVENANCE.md](SOURCE-PROVENANCE.md): where the original comes from
- [CODE-PROVENANCE.md](CODE-PROVENANCE.md): each ported routine and every difference
- [ALGORITHM-ANALYSIS.md](ALGORITHM-ANALYSIS.md): how the generator and the computer player work
- [QA-REPORT.md](QA-REPORT.md): what was checked and what was not
- [LICENSE-AUDIT.md](LICENSE-AUDIT.md), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
- [SOFTWARE_ARCHAEOLOGY.md](SOFTWARE_ARCHAEOLOGY.md), [STORY.md](STORY.md), [CHANGELOG.md](CHANGELOG.md)

## Licence

GNU General Public License, version 3 or later ([LICENSE](LICENSE), the same
text as [COPYING](COPYING)). Original game copyright 2001-2010 Mikhail Kryshen.
