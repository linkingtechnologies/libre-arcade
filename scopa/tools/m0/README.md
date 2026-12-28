# Strumenti M0 (solo audit, non fanno parte del gioco)

Eseguiti il 2026-12-28 in WSL Debian 12. Strumenti: Inform 6.31 (sorgente dal
tag `v6.31` di github.com/DavidKinder/Inform6, `gcc -DLINUX -std=gnu89`),
`frotz` e `sdlfrotz` 2.54+dfsg-3 di Debian, estratti senza installarli.

- `oracle.sh`: esegue le routine originali dell'AI su posizioni costruite.
- `make-playable.sh`: copia di prova giocabile con Frotz 2.54.
- `shim.c`: libreria `LD_PRELOAD` che invia clic a `sfrotz` con il driver video
  `dummy` di SDL (nessuna finestra) e salva i fotogrammi. Compilazione:
  `gcc -shared -fPIC -o shim.so shim.c -ldl`. Variabile `SHIM_SCRIPT`: file con
  righe `wait ms`, `click x y`, `key codice`, `shot nome.ppm`, `quit`.
