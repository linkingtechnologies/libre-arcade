# Provenance

## Original

| | |
|---|---|
| Title | Scopa (graphical Z-code V6) |
| Author and copyright | Copyright (C) 2011 Aldo Cumani |
| Release | 1, serial 110321 |
| Published | 21 March 2011 |
| Source | https://www.ifarchive.org/if-archive/games/zcode/scopa_z6.zip |
| Catalogue entry | https://www.ifwiki.org/Scopa (IFID ZCODE-1-110321-12FA) |
| Downloaded | 2026-12-28, HTTP 200, `Last-Modified: Mon, 21 Mar 2011 22:33:37 GMT` |
| SHA-256 of the zip | `e31c2d72c122709ca3e338fe3285964c07743699be0566febee194d6b39fd8ac` |

## Contents of `reference/`

The original zip and its extraction, unmodified. `.gitattributes` marks them
`-text` so that git does not change their line endings. Check:

```sh
cd scopa/reference && sha256sum -c SHA256SUMS
```

## Authenticity

- Public archival source, server date consistent with the publication.
- The Inform 6.31 compiler rebuilds `scopa.z6` from the sources, with the only
  difference being 5 bytes of the serial number.
- I found no hash published by the IF Archive to compare the zip with: its
  integrity is fixed by our SHA-256.

## Third-party graphics declared by the author

| Deck | Declared origin | Check on Wikimedia Commons (2026-12-28) |
|---|---|---|
| Milanese (French suits) | The author's drawings from a real deck | not applicable |
| Neapolitan, Pict 100–140 | [Carte napoletane al completo.jpg](https://commons.wikimedia.org/wiki/File:Carte_napoletane_al_completo.jpg), Florixc | "Own work", Public Domain Mark, 6 September 2009 |
| Sicilian, Pict 300–340 | [bastoni](https://commons.wikimedia.org/wiki/File:Carte_da_gioco_siciliane_-_bastoni.jpg), [coppe](https://commons.wikimedia.org/wiki/File:Carte_da_gioco_siciliane_-_coppe.jpg), [denari](https://commons.wikimedia.org/wiki/File:Carte_da_gioco_siciliane_-_denari.jpg), [spade](https://commons.wikimedia.org/wiki/File:Carte_da_gioco_siciliane_-_spade.jpg), Matsoftware | "Own work", 26 August 2005; GFDL 1.2+ **and** CC BY-SA 3.0 (GFDL migration) |

The images in the Blorb were not compared pixel by pixel with the Commons photos.

## Decks used in the port (M3, 2026-12-28)

The Neapolitan and Sicilian decks do not come from the Blorb: they are cropped
from the five Commons photos above, downloaded into `reference/decks/` (SHA-1
equal to the one declared by Commons, SHA-256 in `reference/SHA256SUMS`) with
`tools/cards/crop.py`. Licences and changes:
`public/assets/napoletano/NOTICE.txt` and `public/assets/siciliano/NOTICE.txt`.
The two card backs are new.

## Code licence and type of evidence

The original's README says "Gnu General Public License (GPL - see the file
COPYING for details)", without a version number; `COPYING` is the GPL version 2
and the sources have no headers. The evidence for "any version" is section 9 of
the GPLv2 applied to a notice without a number, **not** an "or later" written by
the author. It is the interpretation accepted by the owner of the collection on
2026-12-28: see [docs/LICENSE-AUDIT.md](docs/LICENSE-AUDIT.md). The author was
not contacted.
