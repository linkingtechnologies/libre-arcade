# Provenienza

## Originale

| | |
|---|---|
| Titolo | Scopa (graphical Z-code V6) |
| Autore e copyright | Copyright (C) 2011 Aldo Cumani |
| Release | 1, serial 110321 |
| Pubblicato | 21 marzo 2011 |
| Fonte | https://www.ifarchive.org/if-archive/games/zcode/scopa_z6.zip |
| Scheda | https://www.ifwiki.org/Scopa (IFID ZCODE-1-110321-12FA) |
| Scaricato | 2026-12-28, HTTP 200, `Last-Modified: Mon, 21 Mar 2011 22:33:37 GMT` |
| SHA-256 dello zip | `e31c2d72c122709ca3e338fe3285964c07743699be0566febee194d6b39fd8ac` |

## Contenuto di `reference/`

Lo zip originale e la sua estrazione, senza modifiche. `.gitattributes` li
marca `-text` perché git non ne cambi i fine riga. Verifica:

```sh
cd scopa/reference && sha256sum -c SHA256SUMS
```

## Autenticità

- Fonte d'archivio pubblica, data del server coerente con la pubblicazione.
- Il compilatore Inform 6.31 ricrea `scopa.z6` dai sorgenti, con la sola
  differenza di 5 byte del serial.
- Non ho trovato un hash pubblicato da IF Archive con cui confrontare lo zip:
  l'integrità è fissata dal nostro SHA-256.

## Grafica di terzi dichiarata dall'autore

| Mazzo | Origine dichiarata | Verifica su Wikimedia Commons (2026-12-28) |
|---|---|---|
| Milanese (semi francesi) | Disegni dell'autore da un mazzo reale | non applicabile |
| Napoletano, Pict 100–140 | [Carte napoletane al completo.jpg](https://commons.wikimedia.org/wiki/File:Carte_napoletane_al_completo.jpg), Florixc | "Own work", Public Domain Mark, 6 settembre 2009 |
| Siciliano, Pict 300–340 | [bastoni](https://commons.wikimedia.org/wiki/File:Carte_da_gioco_siciliane_-_bastoni.jpg), [coppe](https://commons.wikimedia.org/wiki/File:Carte_da_gioco_siciliane_-_coppe.jpg), [denari](https://commons.wikimedia.org/wiki/File:Carte_da_gioco_siciliane_-_denari.jpg), [spade](https://commons.wikimedia.org/wiki/File:Carte_da_gioco_siciliane_-_spade.jpg), Matsoftware | "Own work", 26 agosto 2005; GFDL 1.2+ **e** CC BY-SA 3.0 (migrazione GFDL) |

Il confronto fra le immagini del Blorb e le foto di Commons non è stato fatto
pixel per pixel.

## Mazzi usati nel port (M3, 2026-12-28)

I napoletani e i siciliani non vengono dal Blorb: sono ritagliati dalle cinque foto di
Commons qui sopra, scaricate in `reference/decks/` (SHA-1 uguale a quello
dichiarato da Commons, SHA-256 in `reference/SHA256SUMS`) con
`tools/cards/crop.py`. Licenze e modifiche: `public/assets/napoletano/NOTICE.txt`
e `public/assets/siciliano/NOTICE.txt`. I due dorsi sono nuovi.

## Licenza del codice e tipo di prova

Il README dell'originale dice "Gnu General Public License (GPL - see the file
COPYING for details)", senza numero di versione; `COPYING` è la GPL versione 2 e
i sorgenti non hanno intestazioni. La prova di "qualsiasi versione" è la sezione
9 della GPLv2 applicata a un avviso senza numero, **non** un "or later" scritto
dall'autore. È l'interpretazione accettata dal proprietario della collezione il
2026-12-28: vedi [docs/LICENSE-AUDIT.md](docs/LICENSE-AUDIT.md). L'autore non è
stato contattato.
