# Card pictures that could be used

Looked at on 30 December 2026. The game draws its own cards. Of what is listed here, only the cardpics set with Marseille trumps is in this
repository (see [PROVENANCE.md](../PROVENANCE.md)).

| Deck | Where it is | Format | Licence, as found | Open points |
|---|---|---|---|---|
| TarotClub's | `assets/cards/default/` of `Baggel/tarotclub`, 78 files, 5.6 MB | SVG | no notice on the pictures; the repository is GPL version 3 | crowns and arms copied from Wikimedia Commons without credit (see below) |
| cardpics | `data/cards/` of `crowdagger/tnt`, 79 files | PNG, 79×123 | GPL version 2 or later, on the cardpics licence page and inside the pictures | small; the plain trumps carry only a number |
| cardpics, Marseille trumps | `data/cards_marseille/`, same repository | PNG, 79×123 | as above; TnT's README says the added trump art by Jean Dodal is public domain | small |
| Grimaud 1898 | Wikimedia Commons, 79 files, 39 MB | JPEG, about 1500×2700 | public domain on Commons | the BnF asks authorisation and a fee for commercial reuse of its scans |
| Vienna Tarock (T. Kirk) | UltraSol 1.0.2 | GIF, 82×142 | GPL version 2 or later, `COPYRIGHT` file | Austrian pattern, not the French tarot one |
| Ukiyo-e Fuji Tarok (T. Kirk) | UltraSol 1.0.2 | GIF, 75×110 | GPL version 2 or later, `COPYRIGHT` file | trumps numbered up to 22 |
| TaroTux's penguins | the TaroTux jar | GIF, 79×123 | no notice of their own | |
| BzTarot's | `cartes32.res` | bitmap, 80×151 | no licence | not usable |
| "Deck of french tarot playing cards" | freesvg.org, id 197045 | SVG, 3 MB | marked CC0 | no author or source, anonymous uploader, looks like a commercial deck: not trusted |

- cardpics authors: Guillaume Weexsten and Yves Mettier (TnT's README). MaitreTarot's GTK client loads the same
  project's pictures without shipping them.
- `mmai/webtarot` holds 78 SVG cards of the same total size as TarotClub's; they were not compared.

## Where TarotClub's crowns and arms come from

The files carry no author, and the card folder has a single commit (2015, "Hosted game is working"). The lengths of
their paths were compared with those of files on Wikimedia Commons, read in the browser and not saved. A card
whose paths all reappear at the same length in one Commons file was copied from it, or from a common parent.

| Card | Commons file | Matched | Author or uploader | Licence |
|---|---|---|---|---|
| Knight of diamonds | French heraldic crowns - prince du sang v1.svg | 42 of 42 | Cflm001 | CC BY 3.0 |
| Queen of diamonds | French heraldic crowns - marquis et pair.svg | 52 of 52 | Eusebius | CC BY 3.0 |
| Queen of hearts | Heraldique couronne comte et pair.svg | 42 of 42 | Eusebius | CC BY-SA 3.0 |
| Knight of spades | Meuble héraldique Couronne.svg | 118 of the card's 132 | Ssire | CC BY-SA 3.0 |
| King of spades | the same, and Crown of a Royal Prince of the Blood of France (variant).svg | 164 of the card's 190 | Ssire, Sodacan | CC BY-SA 3.0 |
| King of diamonds | French heraldic crowns - King.svg | 155 of the card's 319 | Pbroks13 | CC BY 3.0 |
| Trump 11 | Blason région fr Alsace.svg | 53 of 57 | SanchoPanzaXXI | CC BY-SA 3.0 |
| Trump 20 | Blason Region Fr Corse.svg | 32 of 35 | Ssire | CC BY-SA 3.0 |

- Partial matches, about half of the Commons file: trump 5 (Blason fr Bourgogne-Franche-Comté.svg, Olivier
  Lemoine, CC BY-SA 4.0) and trump 16 (Blason region fr Aquitaine.svg, Reigen, CC BY-SA 4.0).
- Not traced: the other 10 court cards, the other 17 trumps, the Excuse's mandolin and the knot on the trumps.
  Some court cards hold ids in French or Swedish (`BasCouronne`, `Badge-serafims`), so more borrowing is likely.
- The pieces traced need their authors named and, for CC BY-SA, keep that licence. TarotClub's copy gives neither,
  so its GPL notice cannot be taken as the licence of the pictures.
- A deck in the same style could be composed afresh from Commons files chosen for their licence, each credited.
