# L'avversario automatico originale

Riferimenti di riga a [../reference/scopa_z6/source/scopa.inf](../reference/scopa_z6/source/scopa.inf).
"Confermato" indica un comportamento eseguito con le routine originali
([evidence/oracle.txt](evidence/oracle.txt)); il resto è letto nel sorgente.

## Due modalità (`computermove`, righe 619–643)

| Mazzo | Metodo |
|---|---|
| ci sono carte da distribuire | valutazione euristica di ogni mossa del turno (`choosebestmove` + `evaluate`), senza ricerca in avanti |
| mazzo vuoto (ultima smazzata) | ricerca completa negamax fino all'ultima carta (`evaltree`) |

Nessuna casualità nelle decisioni. Nessun Monte Carlo, nessun apprendimento,
nessun alpha-beta.

## Mosse candidate (`generate_moves`, righe 190–224)

1. Tavolo vuoto: posa.
2. Se esistono carte di pari valore, solo quelle prese singole.
3. Altrimenti tutte le combinazioni con quella somma, per numero di carte
   crescente e in ordine lessicografico sull'ordine del tavolo.
4. Altrimenti posa. Una carta che può prendere non può essere solo posata.

## Informazioni usate

Proprio mazzetto, tavolo, propria mano, mazzetto avversario, numero di carte
dell'avversario, chi è il mazziere. Le carte ignote sono ricavate per
differenza (`getunknowncards`, righe 396–404): **prima dell'ultima smazzata non
guarda la mano dell'avversario**. A mazzo vuoto la mano avversaria è deducibile
da chi conta le carte, e il programma la usa.

## Funzione di valutazione (`evaluate`, righe 432–535)

Somma di termini, in quest'ordine.

| Termine | Regola |
|---|---|
| Scopa | prende tutto il tavolo: +100, e salta il termine "lascio scopa" |
| Settebello | lo prende: +100; lo posa: −50 |
| Sparigli | 6 × numero di valori con occorrenze dispari fra carta giocata e prese; segno invertito se il computer è mazziere (vedi anomalia 1) |
| Denari | solo se ha meno di 6 denari. n = denari guadagnati, g = posseduti. Con presa: g+n>5 dà +100 se g<5, altrimenti +50; g+n=5 dà +50; altrimenti 5n. Posando un denaro: −3 |
| Carte | solo se ha meno di 21 carte. c = possedute, d = prese+1. Con presa: c+d>20 dà +100 se c<20, altrimenti +50; c+d=20 dà +50; altrimenti 4d. Posando: −1 |
| Primiera | con presa: aumento della somma dei migliori valori per seme (semi mancanti = 0). Valori: A 16, 2–5 da 12 a 15, 6 18, 7 21, figure 10 |
| Lascio scopa | se non fa scopa e il tavolo risultante somma s ≤ 10: −(100 − p), dove p è la probabilità percentuale che l'avversario non abbia un s (vedi anomalia 2) |

La probabilità è ipergeometrica, calcolata in interi a 16 bit: il numeratore è
ridotto dividendo numeratore e denominatore per lo stesso k finché è ≤ 327, poi
`100*num/den` con troncamento. Il port deve ripetere i troncamenti.

**Spareggio**: vince la **prima** mossa generata con il punteggio massimo
(confermato).

## Finale (`evaltree`, righe 590–617)

Negamax sulla differenza dei punti **della mano in corso** (scope, carte,
denari, settebello, primiera). Ignora il totale della partita e la soglia di
11. Spareggio: vince l'**ultima** mossa generata (confermato), l'opposto della
fase euristica.

## Anomalie

1. **La parità non viene mai aggiornata** (confermato). `parity` è azzerato in
   `deal` e modificato solo dentro `evaluate`, che poi lo ripristina. Il
   "prima" vale quindi sempre zero e il termine non dipende dal tavolo: premia
   (o punisce, se mazziere) solo la forma della presa. Una presa singola vale
   0, 7 = 4+3 vale ±18. Lo "spariglio" come inteso dall'autore non funziona.
2. **Penalità massima quando la scopa è impossibile** (confermato). Se s ≤ 10 ma
   nessuna carta ignota vale s, `favprob` resta 0 e la mossa perde 100 punti,
   come se la scopa avversaria fosse certa. Nella prova: −101 per la mossa
   sicura contro −34 per quella rischiosa.
3. **Ultimo gioco di una smazzata** (letto). Se l'avversario non ha carte,
   `favprob` vale 100 anche se sta per riceverne tre e giocare per primo.

Limiti minori: il rischio di scopa considera solo la presa con una carta di
valore s e solo la risposta immediata; il
contributo della primiera non guarda l'avversario; le soglie di denari e carte
non guardano il punteggio dell'altro.

## Complessità

Fase euristica: poche mosse, ciascuna O(40). Finale: al più 3 carte a testa, poche
centinaia di nodi.

## Isolare il motore

Fattibile come modulo puro, senza DOM.

- Ingresso: tavolo, mano, i due mazzetti, numero di carte avversarie, flag
  mazziere, carte nel mazzo. La mano avversaria nel finale va **dedotta** dentro
  il modulo, non passata: così l'interfaccia resta onesta per un'arena.
- **L'ordine conta** (decide gli spareggi): tavolo in ordine di arrivo, mano in
  ordine di distribuzione, finale con lo stesso ordine di generazione.
- Riprodurre le anomalie; una variante corretta, se mai, sarà un giocatore
  separato.
- Oracolo (livello 1): estendere il banco di [../tools/m0](../tools/m0) a
  posizioni casuali e confrontare punteggi e mossa scelta con il modulo JS.
