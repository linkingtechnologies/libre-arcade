# Architettura dell'originale

Inform 6, Z-machine versione 6, senza libreria standard. `scopa.inf` ha 1859
righe; `milcards.h` contiene le carte milanesi.

## Dati

| Struttura | Significato |
|---|---|
| carta | intero 1–40: seme = (c−1)/10 (0 coppe, 1 denari, 2 spade, 3 bastoni, come nei disegni di tutti i mazzi; le sigle di debug `pcard` invertono gli ultimi due), valore = (c−1)%10+1; 0 = vuoto; settebello = 17 |
| pila | byte 0 = numero di carte, poi le carte |
| `deck[41]`, `table[13]` | mazzo e tavolo |
| `player0[50]`, `player1[50]` | prese (0–40), mano (41–44), scope (45), denari (46), settebello (47), primiera (48), totale (49); 0 = umano |
| `moves` (256 × 16) | pila di mosse: carta, numero di prese, carte prese |
| `dis_hand0/1`, `dis_table` | posizioni a schermo, stabili quando una carta esce |

## Flusso

`Main` → `menu` → `Game` → `Hand` (mescola, 4 carte al tavolo, 6 smazzate di 3+3)
→ `play` → `computermove` o scelta umana → `makemove` → `result`.

## Regole come implementate

| Regola | Dettaglio |
|---|---|
| Mescolamento (105–118) | Fisher–Yates con `random` della Z-machine; **rimescola se fra le 4 carte del tavolo ci sono 3 o 4 re** (non è nel README) |
| Chi inizia | l'umano nella prima mano, poi si alterna |
| Presa | singola obbligatoria sulle combinazioni; combinazione a scelta del giocatore |
| Scopa | tavolo svuotato, mai con l'ultima carta della mano; la carta resta scoperta sotto il mazzetto |
| Fine mano | il resto del tavolo va a chi ha preso per ultimo |
| Punti | scope, carte (>20), denari (>5), settebello, primiera; primiera 0 se manca un seme; parità senza punto |
| Fine partita | almeno 11: vince chi è avanti e si torna al menu; in parità chiede "Do you wish to go on? (ESC = no)" (il README dice che si continua) |

`lasttocap` (ultimo che ha preso) non è azzerato fra le mani: conterebbe solo
in una mano senza prese, di fatto impossibile.

## Interfaccia

Finestre V6, `@draw_picture` da Blorb, mazzo milanese disegnato a rettangoli
(`HardPic`), mouse via `@read_mouse`, 640×480. Un clic sulla stessa carta scorre
le combinazioni; OK conferma e accetta la mossa del computer. ESC due volte o
"abort" riavviano. Tasto nascosto (codice 134): salta le conferme.

## Algoritmico o di piattaforma

| Da portare fedelmente | Da sostituire |
|---|---|
| codifica e ordine delle pile, `generate_moves`, `makemove`/`unmakemove`, `evaluate`, `evaltree`, `primescore`, `result`, mescolamento con la regola dei re | finestre, colori, pulsanti, mouse, Blorb, `HardPic`, `memmove`, output di testo nella finestra nascosta |

## Dipendenze di piattaforma

- Compilatore: Inform 6 (originale 6.31).
- Interprete: V6 con grafica; per i colori usa `EXT:13` e `EXT:29`
  (Standard 1.1). Frotz SDL 2.54 si ferma su quest'ultimo.
- Aritmetica a 16 bit con segno (conta per la probabilità dell'AI).
- Generatore casuale dell'interprete: le sequenze originali non si riproducono
  nel browser; per i test si inietta il mazzo.
- Stato da salvare: mazzo, tavolo, due giocatori, `ply`, `lasttocap`. Il gioco
  non ha salvataggio.
