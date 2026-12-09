# Third-party notices

The detailed list (every file, its origin, its terms) is [`docs/m0/THIRD_PARTY_NOTICES.md`](docs/m0/THIRD_PARTY_NOTICES.md),
with a section per milestone. In short:

| What | Terms | Shipped in the game? |
|---|---|---|
| The 73 game files in `public/data/` (graphics, levels, 21 voices, 8 tunes, resources), by Andy Southgate | Public domain, by the author's own statement in his 2002 source archive ("All content placed in the Public Domain by Andy Southgate 2002"). Not relicensed as CC0 or anything else. | yes |
| The port's code: `public/src/**`, `public/index.html` | GPL-3.0-or-later (`LICENSE`). `public/src/engine/d2.js` also holds the constants and the 72 `strengthcol` bytes of the public-domain game code | yes |
| SDL Asylum 0.3.2, Hugh Robinson, 2006-2009 | GPL-3.0-or-later (header comments in the source). Only numbers for the sound model were taken, no code; its tarball is in `reference/sdl-0.3.2/` | no |
| The author's source archive and the SDL tarball, in `reference/` | as above | no (the `game/` export leaves `reference/` out) |
| GoatCounter visit counter (`gc.zgo.at`), cookie-free | the collection's usual snippet (root `README.md`); the script is loaded from the service's server, not vendored here | loaded by the page |
| Dev tools: ESLint, `@eslint/js`, `globals` | MIT, `devDependencies` only | no |

Not cleared and not used: the 2006 level cells of Asylum 2.02, the commercial packaging, the copy-protection tooling,
the RISC OS modules and the Asylum II sprites (`docs/m0/LICENSE-AUDIT.md`).
