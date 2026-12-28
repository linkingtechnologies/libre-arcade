# Roadmap

D1 (licenza) accettata e M1 autorizzata il 2026-12-28. M2 include lo snippet
GoatCounter richiesto da `AGENTS.md` (decisione del proprietario, che supera il
"nessun tracking" del brief).

Le stime sono del mio tempo di lavoro (Claude), approssimative, senza le
attese per le revisioni del proprietario.

| Tappa | Contenuto | Fatto quando | Stima |
|---|---|---|---|
| M1 (fatta il 2026-12-28) | Motore e AI in moduli JS puri; oracolo sulle routine originali | 10.000 mani identiche (15.372.736 valori), vedi `specs/port-map.md` | fatta |
| M2 (fatta il 2026-12-28) | Interfaccia responsive, italiano e inglese, mazzo milanese, GoatCounter | partite complete giocate in Chrome a 1280×800, 390×844, 844×390 e 320×568; non provata su telefono vero, Firefox o Safari | fatta |
| M3 (fatta il 2026-12-28) | Mazzi napoletano e siciliano da Commons, dorsi nuovi, scelta nel menu, crediti | provenienza in `public/assets/*/NOTICE.txt`, foto e hash in `reference/` | fatta |
| M4 (fatta il 2026-12-28) | Release: README, STORY, PROVENANCE, NOTICES, LICENSE, copertina, scheda nella pagina arcade | `npm run check` verde; la prova su telefono vero resta da fare | fatta, salvo il telefono |

## Vincoli

Vanilla, senza framework, emulatori, WebAssembly, backend; unico tracking il contatore GoatCounter della collezione; layout
`public/` → `game/` e script comuni della collezione; codice nuovo GPLv3;
nessun riferimento al laboratorio nell'interfaccia.

## Rischi

- Spareggi dipendenti dall'ordine: coperti dall'oracolo con ordini casuali.
- Comportamento sul pareggio a 11+: decidere in M2 fra il dialogo originale e
  quanto dice il README (proposta: il dialogo).
