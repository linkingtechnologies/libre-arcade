# Third-party material

All of the original is public domain by the author's declaration of 10 January 1999, reproduced in
[`public/CREDITS.md`](public/CREDITS.md). The doubts about single files are in [`PROVENANCE.md`](PROVENANCE.md).

| Material | Where | Author | Terms |
|---|---|---|---|
| Overdose 1.00: rules, screens and their order | `public/src/rules.js`, `game.js` (translations) | Matthijs Hollemans | public domain; translation GPL-3.0-or-later |
| The 50 levels and their passwords | `public/src/levels.js` (converted) | Matthijs Hollemans, Robert Jan Veldhuizen, Milco Veljanoski, Arnold van Bezooijen | public domain |
| Pictures, palettes, block and letter shapes | `public/assets/gfx/` (byte for byte) | Matthijs Hollemans | public domain |
| Six sound effects | `public/assets/samps/` (byte for byte) | from the author's archive | public domain |
| Title tune, `dynamite9.med` | `public/assets/samps/` (byte for byte) | Matthijs Hollemans ("Dynamite Song") | public domain; origin of its instrument samples not verified |
| Title art and screens | `screenshots/`, `docs/img/`, covers | Matthijs Hollemans, drawn here or captured from the original | public domain |
| The two original archives | `reference/` | Matthijs Hollemans | public domain; the executable also holds the Blitz Basic II runtime of Acid Software |

The cover (`cover.png`, `cover.webp`) sets the original logo and block shapes in an arrangement and on a background gradient
that are new.

## Left out

- `samps/Explo3`: probably not the author's, and never played by the 50 levels.
- The level editor, the development diary and the other working files stay in `reference/`, inside the archive.
- The shareware page of the title sequence: it asks for money by post. The page shows credits instead.

The player of the tune (`public/src/med.js`) and the readers of the Amiga file formats (`public/src/formats.js`,
`tools/lha.mjs`) were written for Libre Arcade. FS-UAE and the AROS ROM were used to run the original and are not
distributed. ESLint is a development dependency only.
