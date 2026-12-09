# ONOFF

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/onoff/public/index.html)**

A puzzle platformer by Daniel Marino and Brad Dunbar, written for js13kGames
2018 ([js13k-2018](https://github.com/starzonmyarmz/js13k-2018), MIT; 6th
overall): reach the star in 25 levels by switching between a light and a
dark world, where only the platforms and spikes of the current one exist.
Restored and re-hosted here.

The game runs from the authors' own files in
[`public/original/`](public/original/), unchanged. It moved by a fixed
number of pixels per screen refresh, so on today's 120 and 144 Hz screens
its jump became too low to finish most levels. A small clock added in front
of it ([`public/src/fixed-step.js`](public/src/fixed-step.js)) makes it run
at 60 steps per second on every screen, as it was designed. One change is
deliberate: the three levels the original draws at random (12, 14 and 17)
sometimes could not be finished, so here they are drawn only from draws
checked in advance to be winnable
([`public/src/draws.js`](public/src/draws.js)). A toolbar page
around it adds instructions, credits, an Italian/English switch and, on
touch screens, four buttons; a gamepad now works even when plugged in after
the game started, and in the menus too. The authors' level editor works
on touch screens, has a Level menu with every command, saves and loads
levels as files, gives a link to share, and removes platforms and spikes
properly (the original's export lost the others; a corrected copy of one
file, [`public/src/editor-fixed.js`](public/src/editor-fixed.js), replaces
it, the original stays untouched). Full
account: [`specs/design.md`](specs/design.md). Authorship:
[`public/CREDITS.md`](public/CREDITS.md). Where the files come from and how
that was established: [`PROVENANCE.md`](PROVENANCE.md).

Controls: A and D (or the arrows) to move, W (or Up) to jump, Space to
switch world. Enter picks in the title menu. On a touch screen: ◀ ▶ to
move, ▲ to jump, ◐ to switch. Gamepad: d-pad to move, A to jump, B to
switch, Start to pick in the menus. EDITOR in the title menu opens
the level editor: drag to move and resize, double-click (double-tap) to
switch a layer, P for a platform, S with U, D, L or R for spikes,
shift-click to remove, G to play the level. Level menu: every command,
Export to file, Import from file, Share link. Help, Editor commands lists
all of it. Nothing is stored in the browser.

## Running it

```bash
npm run dev
```

Then open `http://localhost:8097/`. `npm run build` packages `public/` into
`game/` for deployment to any static web server; `npm start` builds and
serves that packaged output. The game uses ES modules, so it needs a web
server: opening `index.html` from disk does not work.

`npm run check` runs the linter and the tests. The browser tests drive the
installed Google Chrome over the DevTools protocol (set `CHROME` to its path
if it is not in the default Windows location).

## License

The game is MIT, see [`public/LICENSE`](public/LICENSE). Its music and
sound sequencer, TinyMusic by Kevin Ennis, is MIT, see
[`public/LICENSE-TinyMusic-MIT.txt`](public/LICENSE-TinyMusic-MIT.txt). This
folder's own additions (the toolbar page, `game.html`, the 60 Hz clock, the
touch, gamepad and audio helpers, the dev tooling and documents) are GPL-3.0-or-later, see [`LICENSE`](LICENSE).
Details: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

## History

See [`CHANGELOG.md`](CHANGELOG.md).
