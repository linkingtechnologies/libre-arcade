# Port map

Verification level 1 (executable oracle): 11 scripted scenarios, compared at every screen update (a hash of all pixels and
its time) and every sound. `npm test` replays them against hashes recorded from the original; `npm run test:live` runs both
programs.

| Original | Port |
|---|---|
| `main` | `Marryampic.run` |
| `ClSetup::DrawZone`, `DrawScreen`, `DrawOneText`, `Click`, `TheSetupPage` | `drawZone`, `drawScreen`, `drawOneText`, `click`, `setupPage` |
| `ClSetup::ScanCardsetsDirectory`, `ReadCardsetsList` | a fixed list, in the same alphabetical order (`main.mjs`) |
| `ClSetup::LoadPreferences`, `SavePreferences` | `localStorage`, saved when the setup screen is left (the original: on quit) |
| `ClBoard::LoadInfos`, `LoadCardpic`, `LoadDatas` | `loadDatas` |
| `ClBoard::DrawCard`, `DrawCards`, `CleanCard`, `CleanCardPeriodic` | `drawCard`, `drawCards`, `cleanCardPeriodic` |
| `ClBoard::InitGame`, `CardClicked`, `ClickedAt`, `ListenASound`, `TheGame`, `TestMode` | same names, `runTestMode` |
| `ClScores` | `found`, `played`, `showScores` |
| `SFont.c` | `sfont.mjs`, `input` |
| `SDL_BlitSurface`, `SDL_FillRect` | `screen.mjs` |
| `srand`, `rand` (GNU C library) | `rand.mjs` |

## Differences

- The fourth player's pairs and tries are counted.
- Escape on the setup screen quits the original; the page stays on that screen.
- A touch is the left button, a long touch the right one; on a phone, touching a name opens the keyboard.
- The page adds buttons for Space and Escape, a help panel and a link to the arcade.
- Sounds are played by Web Audio.

## Not compared

The French texts, the optional background and results pictures (none of the three card sets has them), full screen, the
browser's own event and audio handling, and how the synthesised sounds sound.
