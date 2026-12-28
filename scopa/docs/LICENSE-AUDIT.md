# Audit delle licenze

Non è un parere legale.

## Codice

**Testo dell'autore** (README, ripetuto nei Credits del gioco): "Its source code
(in the source/ folder of the distribution) is released under the Gnu General
Public License (GPL - see the file COPYING for details)."

- `scopa.inf` e `milcards.h` non hanno intestazioni di licenza né di copyright.
- `COPYING` è il testo della GPL versione 2, giugno 1991.
- In nessun file l'autore scrive "version 2", "only" o "or later".

**Sezione 9 della GPLv2**: "If the Program does not specify a version number of
this License, you may choose any version ever published by the Free Software
Foundation."

| Lettura | Argomenti |
|---|---|
| A: qualsiasi versione, quindi GPLv3 possibile | L'avviso dell'autore nomina la "GPL" senza numero; il rimando a COPYING serve "for details"; il testo della sezione 9 si applica direttamente |
| B: solo GPLv2 | L'autore ha allegato proprio la v2 e vi rimanda; la regola di `AGENTS.md` sul COPYING senza "or later" va in questa direzione |

**Decisione del proprietario, 2026-12-28: lettura A.** Il port è
`GPL-3.0-or-later`.

La lettura A è, a mio giudizio, la più forte, ma è un'interpretazione. Non ho
trovato una fonte esterna autorevole sul caso esatto (la documentazione Fedora
ha rifiutato l'accesso automatico; la FAQ della GPLv2 non tratta la versione
omessa).

Con la lettura B un port derivato dal motore dovrebbe essere GPL-2.0-only,
contro il requisito "codice nuovo GPLv3".

L'AI non ha una licenza separata: è parte di `scopa.inf`. Riscriverla in
JavaScript seguendo il sorgente è un'opera derivata.

## Inventario dei componenti

| Componente | Contenuto | Licenza dichiarata | Uso nel port | Rischio |
|---|---|---|---|---|
| `source/scopa.inf` | regole, AI, interfaccia | GPL senza versione | derivato come GPLv3 (dopo D1) | medio fino a D1 |
| `source/milcards.h` | mazzo milanese a righe compresse | sorgente GPL; disegni di pubblico dominio "as far as I'm concerned" | sì | basso |
| `scopa.z6` | binario | come il sorgente | solo riferimento | nessuno |
| `scopa.blb` Pict 100–140 | napoletano, 52×84 | pubblico dominio (autore e Commons) | sì, meglio dalla scansione Commons | medio: il marchio PD è dichiarato da chi ha caricato, il produttore del mazzo non è identificato |
| `scopa.blb` Pict 300–340 | siciliano, 52×84 | GFDL secondo l'autore | non riusare le immagini del Blorb; ritagliare di nuovo da Commons in CC BY-SA | medio: diritti sul disegno del mazzo stampato ignoti |
| dorso (Pict 100, 300) | motivo geometrico | non dichiarata a parte | ridisegnare | basso |
| testi (Help, Credits, messaggi) | inglese | GPL con il sorgente | riscrivere in italiano e inglese, mantenendo i crediti | basso |
| `README` | documentazione | non dichiarata a parte | solo riferimento | basso |
| `COPYING` | GPLv2 | testo FSF, copia libera | riferimento | nessuno |
| `fdl.txt` | GFDL 1.3 | testo FSF, copia libera | riferimento | nessuno |

## Grafica e GPLv3

- La GFDL non è compatibile con la GPL. I file di Commons offrono però anche
  CC BY-SA 3.0: si sceglie quella, si attribuisce a Matsoftware e le immagini
  restano sotto la loro licenza, separate dal codice. La versione rielaborata
  da Cumani è dichiarata solo GFDL, per questo va rifatta dagli originali.
- Nel repository restano comunque, in `reference/`, i file come distribuiti,
  con `fdl.txt` e `COPYING` accanto.

## Mazzi alternativi

- **BriscoLab**: i mazzi bitmap non sono dichiarati CC0 (vedi il report). Non
  usarli senza una verifica propria.
- **Klondike** (`letele/playing-cards`, `SONDLecT/woodcut-cards`): CC0 secondo
  il suo `THIRD_PARTY_NOTICES.md`; semi francesi, con J, Q, K che corrispondono
  a 8, 9, 10 del mazzo milanese originale. Buon ripiego.
