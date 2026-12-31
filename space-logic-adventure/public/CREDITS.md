# Credits

**Space Logic Adventure**, 2017.

- Jakub Młokosiewicz (`hckr`): idea, code and levels. <https://github.com/hckr/space-logic-adventure>, MIT licence
  ([`licenses/MIT-space-logic-adventure.txt`](licenses/MIT-space-logic-adventure.txt)).
- Graphics: *Space Kit* by Kenney (<https://www.kenney.nl>), adapted by the author. CC0
  ([`licenses/Kenney-Space-Kit.txt`](licenses/Kenney-Space-Kit.txt)).
- Music and sound effects: <https://freesound.org/people/LittleRobotSoundFactory/> and
  <https://freesound.org/people/landlucky/>, adapted by the author. CC BY 3.0
  ([`licenses/CC-BY-3.0.txt`](licenses/CC-BY-3.0.txt)).
- Font: VT323 by Peter Hull. SIL Open Font License 1.1 ([`licenses/OFL-VT323.txt`](licenses/OFL-VT323.txt)).

The [Libre Arcade](https://github.com/linkingtechnologies/libre-arcade) project ported the game to the browser. The new code
of this version is GPL-3.0-or-later (see [`LICENSE`](LICENSE)); what comes from the original keeps its own licences.

## Changes from the original

- The C++ code of the levels, screens and sounds was translated to JavaScript, and the window is drawn pixel by pixel as
  the original draws it. The pictures of the letters were taken from the original's library, SFML.
- *Quit* returns to Libre Arcade. A step that closes the original with an error (level 5) is refused.
- Added: buttons on the screen, a menu that answers clicks and taps, a box for the level code, Italian, a sound switch, a
  layout for small screens, a help screen. The game pauses while the help is read or the page is hidden.
