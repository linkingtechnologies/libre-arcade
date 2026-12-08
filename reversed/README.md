# Reversed

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/reversed/public/index.html)**

A one-button platform puzzle by Mark Vasilkov, written for js13kGames 2015
([reversed-js13k](https://github.com/mvasilkov/reversed-js13k), MIT): a grumpy
ASCII person runs on his own, and all you do is flip gravity. Restored and
re-hosted here.

The game runs from upstream's own files in
[`public/original/`](public/original/), unchanged except for one: the piano
voice of the music (`synth.js`) was replaced with one written from scratch,
because the original's license could not be verified. A toolbar page around
it adds instructions, credits, a music switch and an Italian/English switch.
Full account: [`specs/design.md`](specs/design.md). Authorship:
[`public/CREDITS.md`](public/CREDITS.md).

Controls: click or tap anywhere on the game, or press Space, to flip gravity.

## Running it

```bash
npm run dev
```

Then open `http://localhost:8096/`. `npm run build` packages `public/` into
`game/` for deployment to any static web server; `npm start` builds and
serves that packaged output.

## License

The game is MIT, see [`public/LICENSE`](public/LICENSE); its sound effects
use jsfxr, Apache-2.0, see
[`public/LICENSE-jsfxr-Apache-2.0.txt`](public/LICENSE-jsfxr-Apache-2.0.txt).
This folder's own additions (the toolbar page, the replacement `synth.js` and
the dev tooling) are separately MIT, see [`LICENSE`](LICENSE).

## History

See [`CHANGELOG.md`](CHANGELOG.md).
