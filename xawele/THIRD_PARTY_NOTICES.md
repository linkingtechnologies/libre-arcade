# Third-party material

| Material | Where | Author | Terms |
|---|---|---|---|
| AWELE 1.0: the rules, the computer player and the window (translated) | `public/src/engine.js`, `public/src/script.js`, screenshots | Jean-Paul Berroir | the notice below |
| The English and French rules texts | `public/src/rules.js` | Jean-Paul Berroir | the notice below |
| The Italian rules, translated from the English ones | `public/src/i18n.js` | Jean-Paul Berroir; translation by Libre Arcade | the notice below |
| The original files | `reference/` | Jean-Paul Berroir | the notice below |
| `tkAppInit.c`, not ported | `reference/awele-1.0/` | Regents of the University of California | its own notice, at the head of the file (Tcl/Tk licence) |

The notice of `reference/awele-1.0/COPYRIGHT`:

```text
Copyright (c) 1995   Jean-Paul Berroir

Permission to use, copy, modify, and distribute this
software and its documentation for any purpose and without
fee is hereby granted, provided that the above copyright
notice appear in all copies and that both that copyright
notice and this permission notice appear in supporting
documentation.  No representations are made about the
suitability of this software for any purpose.  It is
provided "as is" without express or implied warranty.
```

The icon, a single hole with four seeds, is a new drawing, and so is the cover: the board in the program's colours, with
the seeds laid out as the script lays them. No font is distributed: the letters are those of the fonts of
the device. ESLint is a development dependency only. The comparison runs the original with `gcc` and Python's Tcl/Tk, which
are not distributed.
