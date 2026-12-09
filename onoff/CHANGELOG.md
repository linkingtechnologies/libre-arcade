# Changelog

## 1.0.0 (2026-12-09)

First release, in the collection's catalogue.

- Added [ONOFF](https://github.com/starzonmyarmz/js13k-2018) by Daniel
  Marino and Brad Dunbar (js13kGames 2018, MIT). The game's own files are
  the original ones, unchanged, and the tests check that they stay so.
- The game runs at 60 steps per second on every screen. The original moved
  a fixed amount per screen refresh, so on 120 and 144 Hz screens the guy
  could no longer jump his own height and most levels could not be
  finished. Checked against the original at 60 Hz, frame by frame, on
  screens from 30 to 240 Hz.
- The collection's usual toolbar: New game, Instructions, Credits, and
  English or Italian. The game's own words are drawn in its pixel typeface
  and stay in English.
- Visit counter (GoatCounter), as in every game here, on the toolbar page
  only.
- Checked that all 25 levels can be won and play exactly as the original:
  each level was won on the original and on this page, and so was a whole
  game from the title to the last level without a death, on 60, 144 and
  240 Hz screens. Deaths, level changes and sounds come at the same moment
  as in the original.
- No more impossible levels. Levels 12, 14 and 17 are drawn at random when
  the game starts, and in the original about one game in twenty drew one
  that could not be finished. Since the game has no saves, that meant
  starting over from level 1. They are now drawn only from 256 draws
  checked in advance to be winnable. This is a deliberate change from the
  original; the authors' own level generator is untouched.
- Touch screens: four buttons appear under the game (beside it in
  landscape): left, right, jump and switch, usable together with several
  fingers. On the menu screens they become up, down, Esc and OK.
- Gamepads work even when plugged in after the game started (the original
  only read a pad it saw at load), and the menus now answer the pad too:
  the d-pad chooses, Start confirms.
- Music and sounds start after the first tap or key press on the page;
  before, a tap on the new buttons or a key pressed on the toolbar could
  leave the game silent.
- No scrolling or zooming of the page on touch screens.
- Level editor: a Level menu with every command (add platform, add spikes
  in four directions, remove, play, back), Export to file and Import from
  file (the authors' own level format, the same text as their G link, so
  files and links are interchangeable), Share link with a Copy button, and
  Help, Editor commands, in English and Italian. A file that is not a level
  is refused with a message naming the first thing wrong.
- The editor works on touch screens: drag with a finger to move and
  resize, double-tap to switch the layer, and Level, Remove then tap an item.
- Shift-click removal in the editor now keeps the other platforms and spikes
  in the exported level. In the original the export kept only the item that
  had just been removed, so a level edited that way was lost on export.
  A corrected copy of the editor is loaded in place of the authors' file,
  which stays unchanged; a browser without import maps keeps the original
  behaviour.
- Links made by the original game (`index.html?level=…`) open and play the
  same on this page.
- Nothing is saved in the browser (no progress, no own levels).
- Checked that a whole game played with the keyboard, with the touch
  buttons and with a gamepad gives exactly the same result as the
  original, frame by frame.
- Checked that the packaged game (`npm run build`), copied into an empty
  folder and served from there, plays with no request failing and nothing
  leaving the site but the visit counter.
- Pictures for the arcade page and the README in `screenshots/`.

Technical details: [`specs/design.md`](specs/design.md).
