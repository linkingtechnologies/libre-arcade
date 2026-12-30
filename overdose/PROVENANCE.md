# Provenance

- Original: Overdose by Matthijs Hollemans ("tICE", of Fantasy Freaks), written in Blitz Basic II for the Commodore Amiga.
  Version ported: `Overdose 1.00 (21.09.96)`.
- Archives, fetched on 30 December 2026 from `https://aminet.net/game/think/` and kept unchanged in `reference/` with their
  checksums (`reference/SHA256SUMS`):

  | File | Bytes | On Aminet since | Holds |
  |---|---|---|---|
  | `Overdose_src.lha` | 245,607 | 12 January 1999 | the source, the pictures, the sounds, the levels, a level editor, the documentation |
  | `overdose.lha` | 200,907 | 7 May 1997 | the released program |

- The source matches the program: all 19 files it includes are byte for byte inside the executable, and where the two were
  compared they behave alike.
- The idea is not the author's: by his own documentation the game is based on "Inverso", from the book *Het Groot Grafisch
  Commodore Boek* by R. Baumann.
- Levels: by Matthijs Hollemans, Robert Jan Veldhuizen, Milco Veljanoski and Arnold van Bezooijen.

## Licence

The file `overdose/README` of the source archive, signed Matthijs Hollemans and dated 10 January 1999:

> Because I no longer actively develop for the Amiga myself, I hereby declare this program, its sources and all related data
> files to be PUBLIC DOMAIN. In other words, you can do anything you like with them.

The evidence is that statement, read in the archive. The Aminet readme files state no licence. `Overdose.Docs`, in both
archives, is older: it says "(C)opyright 1996 Fantasy Freaks" and calls the game shareware. The 1999 declaration supersedes it.

The port itself is GPL-3.0-or-later.

## Doubts that remain

- `samps/Explo3`, the sound of an explosion, carries the tags of another program, another name and a 1991 file date. It is
  probably not the author's, and it is not used: only bombs play it, and no level of the game has any.
- `samps/dynamite9.med`, the title tune, is tagged "tICE 1996" and is the author's. Its instrument names suggest samples from
  collections; where they came from was not verified.
- The declaration covers the levels made by the author's friends; they signed nothing themselves.
- The released executable contains, besides the author's program, the runtime of Blitz Basic II (Acid Software). It is kept in
  `reference/` as published and is no part of the port.
- The documentation and the program carry the author's postal address and telephone number of 1996. The archives are kept
  unchanged; the page shows neither.
- No trademark search was made for the name.

## Abandonment

No later version was found. The author wrote in 1999 that he no longer developed for the Amiga. A web search found no remake and
no browser port (the HTML5 "OVERDOSE" on itch.io is an unrelated action game), and none of the author's public GitHub
repositories, listed on 30 December 2026, is named or described as Overdose, Amiga or Blitz. The Hall of Light database refused
the request. The author was not contacted.
