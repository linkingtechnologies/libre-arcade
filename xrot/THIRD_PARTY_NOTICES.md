# Third-party material

| Material | Where | Author | Terms |
|---|---|---|---|
| XRot 2.0.0: physics, drawing, screens, records (translated) | `public/src/engine.js`, `screens.js`, `game.js`, `records.js`, `words.js` | Masao Shiraishi | XRot's terms (below) |
| Pictures and courses | `public/src/pixmaps.js`, `courses.js`, `screenshots/`, cover | Masao Shiraishi | XRot's terms |
| Original sources, without the backgrounds | `reference/xrot-2.0.0/` | Masao Shiraishi | XRot's terms |
| Bitmap fonts New Century Schoolbook and Times | `public/src/fonts.js`, `reference/font-adobe-75dpi/` | Adobe Systems, Digital Equipment Corporation | the notice in [`public/LICENSE-fonts.txt`](public/LICENSE-fonts.txt) |
| Photograph of the Grand Canyon | `tools/backgrounds/`, `public/src/backgrounds.js` | Bernard Spragg | CC0 |
| Photograph of redwoods | the same | US National Park Service | CC0 |
| Photograph of Mars (PIA00563) | the same | NASA/JPL | public domain |

`public/src/rand.js` is our own implementation of the random number generator of the GNU C library. ESLint is a development
dependency only. The oracle builds the original against the X11, Xext and Xpm libraries of the system; none is distributed.

## XRot's terms

Free software: it may be modified and redistributed; modified versions are passed on with the original README and a list of
the changes; no warranty. Original text and translation: [`public/LICENSE-XRot.txt`](public/LICENSE-XRot.txt). The list of
changes: [`public/CHANGES-FROM-XROT.txt`](public/CHANGES-FROM-XROT.txt).
