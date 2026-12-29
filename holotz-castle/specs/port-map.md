# Port map

Evidence level 1: the original program is run and compared.

| Original | Port | State |
|---|---|---|
| `JRW`, `HCLevel::Load`, `HCMap::Load`, character, enemy, object and rope blocks | `formats.mjs` | all 45 levels read to the last byte |
| `JImageSprite::Load(JRW)`, `JImage::Load` | `formats.mjs` | all 766 sprites |
| `IMG_Load` + `SDL_DisplayFormat` + colour key | `formats.mjs`, `theme.mjs`, `surface.mjs` | 16-bit, black or the file's key transparent |
| `JTimer`, `JSprite`, `JImageSprite` | `sprite.mjs` | ported |
| `HCTheme` | `theme.mjs` | floors, ladders, bars, breaks, objects, ropes, main, ball, random, static, chaser |
| `HCMap`, `HCCell`, `HCBreak`, `HCContFloor` | `map.mjs` | ported |
| `HCCharacter` | `character.mjs` | ported |
| `HCEnemy`, `HCEnemyBall`, `HCEnemyRandom`, `HCEnemyStatic` | `character.mjs` | ported |
| `HCRope` | `rope.mjs` | ported |
| `HCEnemyChaser` | `chaser.mjs` | ported |
| `HCExit` | `exit.mjs` | ported |
| `HCLevel`, `HCObject`, `HCTimer` | `level.mjs` | ported |
| `HCApp` (every state), `HCPlaylist`, `HCLoadSaveSlot`, `HCPreferences` (language, difficulty) | `app.mjs` | keyboard only, no joystick |
| `JTextMenu` | `menu.mjs` | ported |
| `HCScript`, `HCScriptAction` | `script.mjs` | ported |
| `HCText`, the text drawing of `JFont` | `text.mjs`, `canvas-font.mjs` | letters drawn by the browser |
| `HCEnemyMaker` | — | not ported: an empty class, and no level uses it |
| `JChunk`, `JMixer`, the channels of SDL_mixer 1.2 | `sound.mjs`, `audio.mjs` | which sound plays, stops and fades, and when; heard through Web Audio |
| `SDL_LoadWAV` (MS ADPCM) | `wav.mjs` | all 11 files, sample for sample |
| video options, Exit | — | left to the browser |

## What is compared

The oracle (`tools/oracle/`) builds the author's sources with Debian's patches
against SDL 1.2 with the dummy video driver, a virtual clock (40 ms a frame), a
fixed random generator and no audible sound. SDL_image is replaced by a small TGA loader
and SDL_ttf by a stand-in that draws patterned blocks (half the font size wide
per byte), which the comparison draws too.

There are two programs. `harness` runs one level: for each frame it writes the
character's and every enemy's state, position, speed and animation frame, the
objects, the exit, the time left, the count of random numbers drawn, the sounds
started, stopped or faded and a hash of the 640x480 picture. `tools/fuzz.mjs` plays random key presses on every level
and `tools/record.mjs` keeps some of those runs in `test/fixtures/`.
`appharness` runs the whole application: for each frame the screen it is on,
story, level, random numbers, sound calls and the picture's hash. `tools/app-compare.mjs`
plays the key sequences of `tools/scenarios.mjs` (introduction, menu, help,
story scenes, pause, game over, saving and loading, difficulty, languages,
sound switched off, credits); `tools/app-record.mjs` keeps the original's output in
`test/fixtures/app/`.

Not compared: the shapes of the letters (so also the widths of balloons as the
browser draws them), what comes out of the speakers, scripts outside the scenarios' paths picture by
picture, and how fast the original actually runs on real hardware.

## Changes made to the original for the comparison

The oracle differs from the game in these ways, and the port does what the
oracle does:

- it makes no sound: SDL_mixer is replaced by channels that keep time on the
  virtual clock and note each call, under the original `JChunk` and `JMixer`;
  its text is the stand-in above, and only SDL's video subsystem is started;
- `asinf` and `cosf`, which move the ropes, are computed in double and rounded,
  as the browser does; C libraries disagree in the last bit, and after a few
  hundred frames a hanging character would differ by that bit;
- `build.sh` stops `ResetChaseMap` from writing one row and one column past the
  end of its search map;
- the harness zeroes and pads every allocation: the chaser reads counters and a
  path it never sets, and can read past that path.

## Differences on purpose

- The advertisements for two sites that are gone are left out: the introduction
  begins at the MainReactor logo, without the FatalFun.com screen, and the
  closing credits end on "Thanks for playing!" without the addresses of
  MainReactor and FatalFun. The comparison switches them back on (`advert`).
- The browser keeps silent until a key or a click, and the sound stops while
  the page is hidden or its help is open.
- One line of a Swedish script (`sv/level016.hcs`) cannot be read; the port
  leaves it out, where the original would fail on it.
- Saved games and preferences are kept in the browser's storage.
- While the page's own help is open the game stands still.

- The page seeds the random generator from the clock; the original seeds C's
  `rand()` with `time(0)`, with another sequence.
- Reading outside the map, which the original does at its edges, returns the
  nearest cell.
