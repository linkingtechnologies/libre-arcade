# Reversed: design

*Restored* game: upstream's JavaScript is vendored, not re-implemented. No
`reference/` folder, no port map.

Upstream: https://github.com/mvasilkov/reversed-js13k (author Mark Vasilkov),
MIT, snapshot commit `62d6d7349ee3e210e4a82b7cf5640ee9e8aba945` ("Build RC2",
2015-09-13). The repository has 57 commits, all between 2015-08-31 and
2015-09-12, the js13kGames 2015 contest month (theme: "Reversed"); nothing
was added after the deadline. The contest's own copy,
https://github.com/js13kGames/reversed-the-game, has the same files apart
from its `.website/` folder.

## Structure

```
public/
  index.html        toolbar page (Libre Arcade), frames original/index.html
  src/              menu.js, menu.css, i18n.js (Libre Arcade)
  original/         upstream's files, as committed
  LICENSE           upstream's MIT license
  LICENSE-jsfxr-Apache-2.0.txt
  CREDITS.md
```

Upstream is plain HTML/CSS/JS: 19 scripts loaded in order by
`index.html`, three stylesheets, a web manifest, and `build/a.js` (jsfxr,
minified). Its `Makefile` and `buildtool/` run the Closure Compiler and an
HTML minifier to produce the 13 KB contest build (`build/index.html`,
`build/app.js`, `build/app.css`). Upstream's `index.html` loads the source
files directly and needs no build, so that is what is vendored. The build
outputs and the build tooling are not, because nothing here uses them.

`original/` is a byte-for-byte copy of upstream's files at the snapshot
commit (the LF blobs, pinned by `.gitattributes`), except `synth.js`.
`specs/upstream.sha256` lists upstream's SHA-256 for each file, and the
tests check every one of them except `synth.js`.

## Why a frame

`util.js` sizes the game (`#a`, a 960 by 540 stage) to the largest 16:9
rectangle inside `window.innerWidth` by `window.innerHeight`, and positions
the ASCII character (`#p`, outside `#a`) from the same numbers. A toolbar on
the same page would cover the top of the stage, and making room for it would
mean editing that function. In a frame, the window the game measures is
already the space under the toolbar, so no upstream file changes. `trapped/`
frames its story the same way.

The frame is same-origin, so `src/menu.js` can reach the game's globals. It
does so only for the points listed below.

## Local modifications

| File | Change and why |
|---|---|
| `original/synth.js` | Replaced (see the next section). |
| `index.html`, `src/menu.css` (new) | The toolbar every other game here has, with the game in an `<iframe>` filling the rest of the window. The frame's top is set from the toolbar's measured height. The GoatCounter snippet is here, not in `original/`. |
| `src/i18n.js`, `src/menu.js` (new) | Game (New game, Music), Help (Instructions, Credits), and an IT/EN switch (default English, not persisted, like the siblings). Details below. |
| everything else in `original/` | Unchanged. |

## The replacement piano voice

`music.js` generates the background music: every 300 ms it picks up to four
notes from a fixed pattern (the melody), and plays one-second samples that
`generate()` renders at load time, one per note from MIDI 36 to 95, by calling
`synth(w, t)` 44,100 times each, with `w = 2πf` and `t` in seconds.

Upstream's `synth.js` was headed "Piano synth by Iñigo Quílez" and stated no
license. Its likely source is Quílez's "Piano" shader on Shadertoy
(`ldl3zN`, 2013), which could not be read: Shadertoy answers automated
requests with a bot check, and the archived copy was not retrieved either.
Shadertoy's default license is CC BY-NC-SA 3.0, which is non-commercial and
so not compatible with this collection; Quílez also says his code that
implements an algorithm is MIT. Which of the two applies here is unknown, so
the owner chose to replace the file rather than ship it with an open
question.

The new `synth.js` was written from scratch with the same interface. It is
additive: six partials whose frequencies are stretched slightly sharp
(`k·f·√(1 + 0.0004k²)`, as stiff strings are), amplitudes falling as
`k^-1.5`, and a second copy of the fundamental 0.07% sharp for the slow
beating of a unison. Every partial decays exponentially, at
`1.2 + 0.05·f` per second for the fundamental and 60% faster for each partial
above, so high notes are short and low notes ring. A 4 ms attack and a 40 ms
release at the end of the one-second buffer avoid clicks. Partials above
9 kHz are skipped. The constants were tuned against upstream's voice with a
measuring script that renders each note as `music.js` does:

| MIDI note | RMS, upstream | RMS, new | Peak, upstream | Peak, new |
|---|---|---|---|---|
| 36 | 0.520 | 0.514 | 2.99 | 2.05 |
| 48 | 0.367 | 0.387 | 2.98 | 2.07 |
| 60 | 0.260 | 0.281 | 2.98 | 2.00 |
| 72 | 0.182 | 0.196 | 2.94 | 1.91 |
| 95 | 0.093 | 0.085 | 2.76 | 1.52 |

So the music is about as loud and as busy as before, with lower peaks.
Rendering all 60 notes takes about one second on the machine it was tuned on
(upstream: about half a second), during which the page does not respond.
The timbre is different: this is a new voice playing the same melody, not a
reconstruction of the old one. Upstream's voice also did not fade out by the
end of its buffer (the lowest note was still at about 12% of its peak), which
the new one does.

`music.js` itself is upstream's and MIT. Its header says it is "heavily based
on work by Joshua Koo (zz85)". That work was looked for (zz85's 114 public
repositories and 76 gists, including his MIDI projects `jasmid`,
`wild-web-midi` and `midiviz`) and not found. The credit is kept, in the file
and in `public/CREDITS.md`.

## What `menu.js` does to the game

All of it from outside, at the frame's `load` event (and again after each
New game, since that reloads the frame):

- **Translation.** English is upstream's own text, untouched. In Italian:
  - the title screen's three DOM strings (`#s` "NEW GAME", the "– starring –"
    and "Grumpy ASCII person" lines of `#t`, and the Music label) are swapped
    for Italian and back;
  - the canvas text goes through `fillText` and `measureText` on paint.js's
    one 2D context (`canvas`), which `menu.js` wraps. A string that is
    exactly `"<level name>"`, `PROTIP: <tip>` (both built from upstream's own
    `levelNames` and `tutorials` arrays, so the keys cannot drift) or one of
    the four ending lines in `paint-ending.js` is replaced with the matching
    entry in `i18n.js`; any other string passes through. Wrapping
    `measureText` too keeps the rounded box behind each line sized to the
    translated text.
- **Repaint on switching language.** The level's text is painted once, when
  the level starts, so a switch repaints the level (`paintLevel`, plus
  `paintEnding` on the last one). `paintLevel` picks a random background
  pattern with `coin()`; `menu.js` wraps `coin` and `paintLevel` to record
  the flips of the last real paint and replay them, so the repaint looks the
  same apart from the text.
- **Music.** `music.js` creates its `AudioContext` at load, before the
  player has touched anything, and browsers now start such a context
  suspended and keep it so until the page calls `resume()` after a user
  gesture; upstream never does, so its music would stay silent. `menu.js`
  calls `resume()` on the first pointer or key event in the frame (and on
  the toolbar). Game, Music toggles upstream's own `enableMusic` and its
  checkbox, which during play sits under upstream's full-screen click layer
  `#i` and cannot be clicked. The menu item is hidden where upstream has no
  music (no Web Audio, or `isMobile`).
- **Focus.** Upstream listens for Space on the frame's `document.body`, so
  after a menu or a dialog `menu.js` gives focus back to the frame. A Space
  released on the toolbar page itself with nothing focused calls upstream's
  `flipGravity()`.
- **New game** reloads the frame. Upstream has no other way back to the
  title screen: its last tip says to reload the page.

The Italian level names keep their references where Italian has a usual
form: "Un piccolo passo per un uomo" (Armstrong), "Una porta sull'estate"
(Heinlein's *The Door into Summer*, published in Italian as *La porta
sull'estate*), "È stato un trionfo" (the song at the end of *Portal*), and
"Ma la principessa è in un altro castello" (*Super Mario Bros.*). The ending
lines are drawn with a maximum width of 320 px, so the Italian ones were
kept short enough not to be squeezed much. "Tetris all the way down" (a play
on "turtles all the way down") is upstream's level name, kept in both
languages as part of the game's text; it is not used anywhere in this
collection's own naming.

## Behaviour worth knowing (upstream, left as is)

- The character runs right on its own. Click, tap or Space flips gravity
  (Space on key release). Touching spikes restarts the level; there are no
  lives.
- Ten levels with obstacles, then level 11 ("Written for js13kGames–2015"),
  a dedication with nothing to avoid, then the ending, where the character
  stays boxed in. The game has no menu or reset of its own after that.
- The game keeps running behind an open dialog: nothing pauses it.
- The speed depends on the screen's refresh rate. The character moves 4 px
  per animation frame, while gravity and falling use real elapsed time, so on
  a 144 Hz screen the run is 2.4 times faster than at 60 Hz and the jumps are
  flatter. Every level can still be finished at 30, 60, 120 and 144 Hz (see
  Verification).
- No music on phones and tablets (`isMobile`, from the user agent), and
  upstream's README notes mobile browsers may stay silent until a tap.
  The sound effects are jsfxr WAVs in `<audio>` elements.
- On touch screens NEW GAME answers `touchstart`, which browsers do not count
  as a user gesture, so the first level's start sound is refused (the console
  shows a `NotAllowedError`); later taps play sounds normally.
- The level patterns, the backdrop's floating squares and the palette change
  at random.
- A commented-out tip in `levels.js` ("Cake will be available at the
  conclusion of this level") and `companion-cube.js` are further *Portal*
  nods.

## State

None persisted. No `localStorage`, no network calls apart from the
GoatCounter beacon.

## Verification

Level 3 (documented review) for the game as a whole: there is no other
original to diff against. Every upstream file but one is hash-checked
against upstream's commit.

**Every level can be finished.** `tools/solve-levels.mjs` runs upstream's own
`levels.js`, `loader.js`, `collide.js`, `main.js` and `control.js` (unmodified,
read from `public/original/`) in a Node VM with drawing and sound stubbed out
and a fixed-step clock. For each level it searches, frame by frame, for a
sequence of gravity flips that reaches the right edge without a death. Each
of the ten obstacle levels has one (1 to 6 flips at 60 Hz) and so does the
dedication (none needed). The ending cannot be left, as intended. The same
holds at 30, 60, 120 and 144 frames per second, and `test/levels.test.mjs` keeps
60 and 144 checked.

The 60 Hz solution was then replayed in the real game in headless Chrome,
on the toolbar page with the game in its frame, starting from upstream's
own NEW GAME link. The game's clock was stepped exactly 1/60 s per animation
frame and the flips were sent between frames. The run went from level 1 to
the ending with 24 flips and no deaths. A first replay that started the
fake clock at the real `Date.now()` (about 1.7·10¹² ms) died once on level 4:
at that magnitude a 1/60 s step loses precision, the per-frame time drifts
from the solver's, and the search's solutions are frame-exact. Starting the
clock at 0, as the solver does, removed the difference. A human player has
far more slack than these solutions, which are only proof that a way
through exists.

The shell was checked in headless Chrome with the browser's real autoplay
policy (title, play, language switch on a level and on the ending, New game,
Music, the dialogs, and a phone-sized window). The replacement voice is
compared by measurement (the table above), not by ear against upstream.

## Search description

`public/index.html` carries a `<meta name="description">` with the text the arcade page uses for the game, so that search results have something to show.
Nothing else in the page changes.

## Page heading

`public/index.html` carries an `<h1>` with the game's name, hidden from sight, so that screen readers and search
engines find a heading. Nothing else in the page changes.
