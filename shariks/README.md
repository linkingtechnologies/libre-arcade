# Shariks

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/shariks/public/index.html)**

A JavaScript port of [Shariks](https://www.games1729.com/archive/) 0.3.0 by
Mikhail Kryshen (copyright 2003–2014, GPL-3.0-or-later), originally a Java
desktop game and applet. You are a ball in a field of small grey balls that
tie themselves to whatever comes close. Turn them all your colour and keep
them all tied to you, while the big balls barge through and, with two to four
players on one keyboard, the others steal them.

The port is checked against the original Java classes: seeded games are
bit-identical frame by frame. See [`specs/port-map.md`](specs/port-map.md).

## Controls

| Players | Green | Blue | Red | Black |
|---|---|---|---|---|
| 1 | arrows | | | |
| 2 | arrows | W A S D | | |
| 3 | arrows | P L ; ' | W A S D | |
| 4 | arrows | P L ; ' | Y G H J | W A S D |

Menu: ↑ ↓ Enter. Esc opens the menu and resumes. Pause freezes the game. Keys
are read by position, as on a US keyboard. A physical keyboard is required.

## Running it

```bash
npm run dev     # serve public/ at http://localhost:8080/
npm run check   # lint and tests
```

`npm run build` copies `public/` to `game/`; `npm start` builds and serves it.
The page uses ES modules, so it needs a web server, not a double click.

## Checking against the original

The tests compare with digests recorded from the Java program. To record them
again (JDK 9 or later; set `JAVA` and `JAVAC` if needed):

```bash
node tools/oracle/run.mjs --record       # 20 seeded games, every frame
node tools/oracle/pictures.mjs --record  # sprites and pictures (needs Chrome)
node tools/screenshots.mjs               # plays the page and takes screenshots
```

## What differs from the original

- The window keeps its 780×546 field and is scaled to the browser.
- The simulation advances in fixed 1/60 s steps. The original passed the real
  frame time, so its games were never exactly repeatable.
- Keyboard auto-repeat is ignored. In Java on Windows, repeated key presses
  turn a held diagonal into a straight line.
- Menu entries can also be clicked. Losing focus releases the keys.
- Instructions, credits (Italian and English) and a link to Libre Arcade are
  added under the field. The game waits while a panel is open.
- Text and line smoothing come from the browser and differ by a few pixels.

## Licence

GPL-3.0-or-later. See [`LICENSE`](LICENSE),
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) and
[`PROVENANCE.md`](PROVENANCE.md).
