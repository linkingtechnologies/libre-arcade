# Scopa

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/scopa/public/index.html)**

HTML5 port of **Scopa**, the Italian card game that Aldo Cumani wrote in 2011 in Inform 6 as a graphical game for version 6 of the Z-machine. You play one hand of cards against the computer, up to 11 points. The computer player is the original one, move for move, and was checked against the original's own routines.

## Play

- **Goal.** Capture cards from the table with a card of the same value, or with one worth their sum. A single card of the same value must be taken before a sum. Points: each scopa (the table cleared), most cards, most coins, the best primiera and the seven of coins. First to 11 wins.
- **Controls.** Click or tap a card of your hand; click it again to see the other captures it allows; **OK** confirms. Then **OK** accepts the computer's move.
- **Keyboard.** **1**, **2**, **3** choose a card, **Enter** confirms, **Esc** twice gives up the game.
- **Decks.** Milanese (French suits), Neapolitan and Sicilian (Italian suits): the card you click on the menu starts a game with that deck.
- **Languages.** Italian and English, with the IT and EN buttons.

## What is preserved

- **The rules** of the original program, including dealing again when three or four kings open the table and asking whether to go on after a tie at 11 or more.
- **The computer player**, with its habits and its mistakes: the odd/even counting that never updates, and the fear of a scopa that no unseen card can make. See [`docs/ORIGINAL-AI-ANALYSIS.md`](docs/ORIGINAL-AI-ANALYSIS.md) (in English).
- **The Milanese cards** that Cumani drew, pixel for pixel.
- **The table layout**: where the piles, the deck and the cards lie, and the round summary.

New here: the responsive page, the Italian text, the keyboard controls, each move written out in words, and the Neapolitan and Sicilian cards, cut again from the photos that the original had started from. The original's Quit button is left out.

What was checked, and how far, is in [`specs/port-map.md`](specs/port-map.md); where the files come from and their licences are in [`PROVENANCE.md`](PROVENANCE.md) and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

## Run

```sh
npm run dev      # serve public/ at http://localhost:8080
```

There is no framework and no build step to play: `public/` is plain HTML, CSS and JavaScript (ES modules), served by any static web server. `npm run build` packages `public/` into a gitignored `game/` folder; `npm start` builds and serves it.

## Test

```sh
npm run check    # lint + node --test
```

The tests replay three seeded matches against digests of the original's output. The full comparison, 10,000 rounds, runs the original routines in `dfrotz` and needs WSL with Inform 6.31: `node tools/oracle/run.mjs`.

## Licence

The port's code is GPL-3.0-or-later ([`LICENSE`](LICENSE)). The card pictures have their own terms: the Milanese ones are public domain according to their author, the Neapolitan photo is public domain, the Sicilian cards are [CC BY-SA 3.0](LICENSES/CC-BY-SA-3.0.txt).
