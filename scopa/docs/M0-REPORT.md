# M0: Scopa di Aldo Cumani (2011), audit di recupero

Data dell'audit: 2026-12-28. Nessun gioco implementato, nulla pubblicato.

## Verdetto: GO

**Aggiornamento 2026-12-28.** Il proprietario ha accettato la lettura A della
licenza (D1), ha autorizzato M1 e ha deciso di mantenere GoatCounter (D4). Il
verdetto passa da HOLD a GO; il testo che segue resta com'era al momento
dell'audit.

### Verdetto dell'audit: HOLD

Il recupero è tecnicamente pronto e interessante. Resta un solo punto da
decidere, sulla licenza del codice (D1). Se il proprietario accetta la lettura
della sezione 9 della GPLv2 descritta in [LICENSE-AUDIT.md](LICENSE-AUDIT.md),
il verdetto diventa **GO**.

Perché non GO subito: l'autore scrive "GNU General Public License (GPL - see
the file COPYING for details)" senza numero di versione, i sorgenti non hanno
intestazioni di licenza e COPYING è la GPLv2. La sezione 9 consente di scegliere
qualsiasi versione quando il programma non ne indica una; si può però
sostenere che il rimando a COPYING indichi la 2. Inoltre `AGENTS.md` della
collezione dice che un COPYING GPL-2.0 senza "or later" esplicito resta
GPL-2.0-only.

| Criterio per il GO | Esito |
|---|---|
| Sorgenti disponibili e completi | Sì, ricompilati (5 byte di differenza: il numero di serie) |
| Licenze compatibili con GPLv3 | **Da decidere** (codice); grafica risolvibile |
| Interesse archeologico | Sì: Z-machine V6 grafica e un'AI con anomalie documentabili |
| Giocabilità dell'originale | Sì, con una patch di prova su Frotz 2.54 |
| Nessun port HTML5/JS nativo | Nessuno trovato (ricerca non esaustiva) |

## Fatti verificati

**Distribuzione e storia**
- `scopa_z6.zip` da IF Archive: 259219 byte, SHA-256 `e31c2d72…9fd8ac`
  (tutti gli hash in [../reference/SHA256SUMS](../reference/SHA256SUMS)).
- Release 1, serial 110321; pubblicazione 21 marzo 2011 (IF Archive, IFWiki).
- Un solo autore, Aldo Cumani. Nel README la data è febbraio 2011.

**Sorgenti**
- `scopa.inf` e `milcards.h` bastano: non includono la libreria Inform.
- Inform 6.31 (la versione indicata nell'header del binario) produce 101376
  byte identici a `scopa.z6` tranne 5 byte del numero di serie (data di
  compilazione). Inform 6.41 compila senza avvisi ma genera codice diverso.

**Esecuzione** (dettagli sotto)
- Il binario originale **si ferma con "Illegal opcode"** in Frotz SDL 2.54 al
  primo pulsante disegnato; togliendo le due chiamate `EXT:29` si gioca.

**AI**: deterministica, a un solo turno, più ricerca completa nell'ultima
smazzata. Tre anomalie, dettagliate in
[ORIGINAL-AI-ANALYSIS.md](ORIGINAL-AI-ANALYSIS.md).

## Test effettivamente eseguiti

Interprete: `sfrotz` 2.54 (Debian) in WSL, driver video `dummy`, clic simulati.

| Verifica | Esito | Come |
|---|---|---|
| Avvio dell'originale non modificato | Errore "Illegal opcode" | fotogramma |
| Avvio della copia di prova | Menu e tavolo corretti | fotogrammi |
| Partita completa contro il computer | 13 a 1 per il computer, "I WIN!!!", ritorno al menu | clic automatici sempre sulle carte della mano |
| Riepiloghi di mano | Punti coerenti con i conteggi mostrati nei fotogrammi controllati | lettura visiva |
| Mazzi francese, napoletano, siciliano | Tutti disegnati | fotogrammi |
| Penalità di scopa, parità, spareggi | Confermati | routine originali in un banco di prova ([evidence/oracle.txt](evidence/oracle.txt)) |

**Non verificati in esecuzione**: che ogni presa rispetti le regole (letto nel
sorgente, non controllato mossa per mossa), la scelta fra più combinazioni, il
pareggio a 11 o più, la primiera con un seme mancante, ESC e "abort", le
schermate Help e Credits, la vittoria del giocatore umano, altri interpreti
(Windows Frotz, Bocfel).

## Porting esistenti

- Nessun port HTML5/JavaScript del gioco di Cumani trovato con ricerche web.
- L'originale gira in interpreti V6 (Frotz). Il supporto grafico V6 negli
  interpreti web risulta parziale o assente
  ([Bocfel](https://cspiegel.github.io/bocfel/v6.html)); non provato.
- Esistono molte Scope online e almeno alcune in JavaScript
  ([OMerkel/Scopa](https://github.com/OMerkel/Scopa),
  [scopa.nongnu.org](https://scopa.nongnu.org)): dai risultati di ricerca non
  risultano derivate da questo gioco. Il codice non è stato confrontato.

## Abbandono

**Inattività, non abbandono dichiarato.** Non è stata trovata nessuna versione
successiva, nessun repository, fork o manutenzione di Scopa, e nessuna
dichiarazione dell'autore. IF Archive ospita di suo anche Zen Speaks! (1999) e
Mysterious Adventures in Z6 (gennaio 2011); l'autore ha inoltre scritto
`sfrotz`, poi confluito in Frotz (da ricerca web, date non concordi). La
ricerca non è esaustiva.

## Ipotesi (non provate)

- L'errore `EXT:29` dipende dall'interprete (Frotz attuale), non dal gioco: lo
  `sfrotz` dell'autore probabilmente gestiva l'opcode.
- Le tre anomalie dell'AI sono sviste e non scelte di progetto.
- Il serial 110321 indica che `scopa.z6` corrisponde al `scopa.inf` distribuito
  (la ricompilazione lo conferma a meno dei 5 byte).

## Decisioni per il proprietario

| | Domanda | Proposta |
|---|---|---|
| D1 | Accettare la GPL "qualsiasi versione" (sezione 9) e quindi GPLv3? | Sì, documentandolo in PROVENANCE. In alternativa, chiedere conferma all'autore (indirizzo nel README; non contattato) |
| D2 | Riprodurre le anomalie dell'AI? | Sì nel giocatore fedele; eventuale variante corretta separata, più avanti |
| D3 | Quali mazzi nella release? | Milanese (vettorializzato da `milcards.h`) più napoletano; siciliano rifatto dagli originali Commons in CC BY-SA |
| D4 | Contatore GoatCounter? | Il brief dice nessun tracking, `AGENTS.md` lo richiede in ogni gioco: senza indicazioni seguo il brief |

## Altri avvisi

- **La premessa sui mazzi CC0 di BriscoLab non regge.** I mazzi bitmap in
  `briscola/public/assets/decks` non sono dichiarati CC0: il loro `NOTICE.txt`
  chiede una verifica prima della ridistribuzione e
  `THIRD_PARTY_NOTICES.md` dice che la grafica regionale non è inclusa, mentre
  lo è. Mazzi CC0 dichiarati si trovano in `klondike/` (semi francesi).
- Il brief chiede `docs/` e `reference/`: ho usato quelli dentro `scopa/`,
  anche se gli altri giochi usano `specs/` e `reference/<nome>/`.

Stima e tappe: [PORTING-ROADMAP.md](PORTING-ROADMAP.md). M1 non inizia senza
autorizzazione.
