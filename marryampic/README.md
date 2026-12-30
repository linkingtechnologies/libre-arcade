# Marryampic II

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/marryampic/public/index.html)**

A memory game in which every pair of cards has its own sound. Find any pair and hear it, or hear a sound first and find
the pair that makes it. Marc Le Douarain wrote it in C++ with SDL (version 0.8, January 2009, from a Marryampic for the
Amiga of 1999); this is that program translated into JavaScript and compared with the original running.

- The rules, the screens, the messages, the timing and the random deals are the original's. The same input gives the same
  screen at every update and the same sounds: see [`specs/port-map.md`](specs/port-map.md).
- The original ships no card sets. The three here, **Animals**, **Instruments** and **Arcade**, are new: 14 pairs each,
  in the original's card set format, with sounds synthesised by [`scripts/deck-sounds.mjs`](scripts/deck-sounds.mjs).
  The animal calls are imitations made by code, not recordings.
- One bug is fixed: the original never counted the fourth player's pairs and tries.
- English, or French for a French browser (`?lang=fr`), as in the original. Mouse, touch and keyboard. The sounds have not
  been judged by ear, and touch has not been tried on a real phone.

## Playing

Click the lines of the first screen to change the number of players, their names, the card set, the rule and the preview
time; right click or long press goes backwards. **Space** there starts the test mode, which shows every card with its
sound. While playing, **Space** plays the sound to find again and **Esc** goes back.

## Commands

`npm run dev`, `npm run build`, `npm start`, `npm test`, `npm run lint`, `npm run check`. `npm run decks` draws the card
sets and synthesises their sounds again (needs Edge or Chrome). `npm run test:live` compares with the original program,
after building it with [`tools/oracle/build.sh`](tools/oracle/build.sh) on Linux or WSL. If port 8080 is taken:
`node scripts/serve.mjs public 8117`.

## Licence

Marryampic II is free software under the GNU GPL version 2 or later; this port is GPL-3.0-or-later. See
[`PROVENANCE.md`](PROVENANCE.md) and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
