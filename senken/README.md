# Senken

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/senken/public/index.html)**

A city building game by Tim Martin and others (2003), brought to the browser.

In six towns you can buy and sell land, shape it, lay roads, build and demolish,
as with the original client, and the days go by: zones fill up, taxes come in and
upkeep goes out. Each town has its goal, and the reports of the original tell how
you are doing; you can borrow, pay back and set the taxes, and ask about any
square. Play over a network is left out.

| Stage | State |
|---|---|
| Study of the original (`docs/m0-report.md`) | done |
| Rules, without an interface, identical to the original | done |
| The isometric map, drawn as the original draws it (two faults corrected, see `specs/port-map.md`): move, turn, zoom | done |
| The 31 tools of the menu: land, heights, zones, roads, buildings, demolishing; what they highlight, cost and order | done |
| Time: the original's four speeds and pause, the date, growth, income and upkeep | done |
| Goals, income statement, statistics, population, mood, the end-of-game message | done |
| Loans and tax rates | done |
| The window about one square | done |
| Weather picture, the other views | not ported |

## Layout

- `public/src/rules/`: the rules, plain JavaScript modules. `server.js` takes the
  original's text commands and answers as the original does.
- `public/src/view/`: the map on the screen and the building tools, from the
  original client, with the figures of its reports; `public/src/app.js`,
  `public/src/report-pages.js` and `public/index.html`: the page.
- `public/data/`: the original's scenarios, object descriptions and pictures,
  unchanged.
- `reference/`: the original source, unchanged.
- `tools/`: the two oracles (the original, built to be scripted and to paint into
  memory) and the comparisons.
- `specs/port-map.md`: what corresponds to what, and how it was checked.

## Commands

```sh
npm install
npm run check
npm run dev
```

`npm run dev` serves the page on port 8080. `npm run compare` needs transcripts of
the original: see `specs/port-map.md`.

## Controls

Pick a tool in the menu, press on the map, drag, let go. Escape cancels a stroke,
or puts the tool away.

With "Move the map" (the port's own, chosen at start) dragging moves and a double
click or double tap centres. With a tool in hand, the right or middle button or
two fingers move. Arrow keys always move; + and − (buttons, keys, mouse wheel,
two fingers) zoom; ⟲ ⟳ or Q and E turn.

The page opens on the Easy town. A town starts at normal speed, a day every second and a half (3 s slow, 1 s fast,
0.5 s fastest). The clock stops while a window is open or the page is hidden.

"Reports" shows the goal, the income statement, statistics, population by age and
what people think, as they are at that moment. It also holds the loans (30 years
at 7% a year, within the town's limit) and the four tax rates.

A right click that does not drag, or a press with "About a square", tells what
stands there, who owns it, what it is worth and what it lacks.

Building needs a mouse or touch: there are no keys for it. Touch was tried with
synthetic pointer events and a phone-sized window, not on a real phone.

## As in the original

A town left alone can run into debt: Big city does at its first change of month,
Grow city within a year. Debt has no consequence, but while the money is below
zero nothing can be bought or built: only a sale of land worth more than the
debt goes through.

In Big city the change of month takes 0.3 to 0.5 seconds on a desktop computer,
during which the page does not answer.

## Licence

GNU General Public License, version 2 only. See `PROVENANCE.md` and
`THIRD_PARTY_NOTICES.md`.
