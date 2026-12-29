# Holotz's Castle

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/holotz-castle/public/index.html)**

Juan Carlos Seijo Pérez's platform game (version 1.3.14, C++/SDL, GPL), being
ported to the browser. It reads the author's own levels and sprites, and is
checked against the original program frame by frame.

The whole game plays: the introduction, the menu, the 45 numbered files (34
levels and 11 story scenes), the two stories, the four difficulties, pause,
saved games, the closing credits and the 13 languages.

The music and the effects are the original's, started and stopped where the
original does it. One of its habits is kept: with sound turned off the closing
credits still play their music.

The original's advertisements for FatalFun.com and www.mainreactor.net, sites
that are gone, are removed from the introduction and the closing credits.

The video options and Exit of the desktop menu are left out, since the browser
decides those. Text is drawn by the browser with the game's own font, so its
letters differ by some pixels from the original's.

## Run it

```sh
npm run dev      # serve public/ on port 8080
npm run check    # lint and tests
npm run build    # copy public/ to game/
```

Controls: arrows to walk and climb, Space to jump, P to pause, Esc for the menu,
F1 for the original's help. In a story scene Space hurries the balloon on and
Enter skips the scene. Saved games stay in the browser.

## Where things are

- `public/`: the game. `public/data/` holds the original files, unchanged.
- `reference/`: the original source archive and Debian's packaging archive.
- `specs/port-map.md`: which original function each part follows, and what has
  been compared.
- `tools/`: the oracle (the original built headless) and the comparison.
- `docs/m0/`: the report written before the port was started.

See [PROVENANCE.md](PROVENANCE.md) and
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Licence:
GPL-2.0-or-later ([LICENSE](LICENSE)).
