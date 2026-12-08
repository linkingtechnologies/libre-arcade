# Credits

## Reversed

The game itself, in [`original/`](original/). Vendored byte for byte except
`synth.js` (see below and [`specs/design.md`](../specs/design.md)).

- **By**: Mark Vasilkov ([@mvasilkov](https://github.com/mvasilkov)), written
  for js13kGames 2015
- **Source**: https://github.com/mvasilkov/reversed-js13k (the contest's own
  copy is https://github.com/js13kGames/reversed-the-game)
- **Snapshot**: commit `62d6d7349ee3e210e4a82b7cf5640ee9e8aba945`
  ("Build RC2"), 2015-09-13
- **License**: MIT, see [`LICENSE`](LICENSE) (copied unmodified from
  upstream; `original/LICENSE` is the same file)

### Music

`original/music.js` (the melody generator) is upstream's, under upstream's
MIT license. Its first line says it is "heavily based on work by Joshua Koo
(zz85)". That credit is kept as upstream wrote it. The earlier work it refers
to was not found: none of zz85's public repositories or gists contains this
code (checked 2026-12).

Upstream's `synth.js`, the piano voice `music.js` plays, was headed "Piano
synth by Iñigo Quílez" with no license stated, and its terms could not be
verified. It is **not** included here. `original/synth.js` is a replacement
written from scratch for this collection with the same interface: a different
piano voice playing the same melody. It is covered by this folder's own
[`LICENSE`](../LICENSE) (MIT), not by upstream's.

## Vendored libraries

- **jsfxr** (`original/build/a.js`, minified by upstream), the sound-effect
  synthesizer, by Markus Neubrand: https://github.com/mneubrand/jsfxr, itself
  a port of Thomas Vian's as3sfxr. Apache License 2.0, see
  [`LICENSE-jsfxr-Apache-2.0.txt`](LICENSE-jsfxr-Apache-2.0.txt) (copied from
  jsfxr's repository at commit `b2bfe50fddc7e281e1c1944870071b2ccd2c0440`).
  Upstream credits it in its README; it ships no license text of its own.

## Added here

`index.html` (the toolbar page that frames the game), `src/menu.js`,
`src/menu.css` and `src/i18n.js` (the Italian and English text, including an
Italian translation of the game's own level names, tips and ending), and
`original/synth.js` (above) are new and not by the original author.

## Vulnerability check (2026-12-08)

Not applicable: no third-party runtime dependencies beyond the bundled jsfxr,
which makes no network calls. Upstream has no analytics or remote references.
