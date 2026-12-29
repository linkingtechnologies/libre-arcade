#!/bin/sh
# Compila l'oracolo dall'archivio originale di XPat2 1.07 (Linux o WSL, gcc) e
# stampa il percorso del programma. Uso, dalla cartella xpat2:
#   sh tools/oracolo.sh reference/originals/xpat2_1.07.orig.tar.gz
# Senza gli archivi originali si può usare la copia filtrata:
#   sh tools/oracolo.sh reference/xpat2-1.07-filtered
set -e
QUI=$(cd "$(dirname "$0")" && pwd)
W=$(mktemp -d /tmp/xpat-oracolo.XXXXXX)
if [ -d "$1" ]; then
    cp -r "$1/src" "$W/src"
    chmod -R u+w "$W/src"
else
    tar xzf "$1" -C "$W" xpat2-1.07/src
    mv "$W/xpat2-1.07/src" "$W/src"
fi
cp "$QUI/oracolo.c" "$W/src/"
cd "$W/src"

# Tre correzioni, applicate solo a questa copia temporanea e anche nel porting
# (docs/algorithms.md):
# 1. save_game scrive 32 valori in un vettore da 24;
sed -i "s/long args\[24\];/long args[NARGS];/; s/unsigned char p\[4 \* 24\];/unsigned char p[4 * NARGS];/" loadsave.c
# 2. annulla e ripeti non aggiornano il contatore dei rimescolamenti;
sed -i "s/SlotShuffle(0);/SlotShuffle(0); --game.counter[1];/; s/SlotShuffle(1);\$/SlotShuffle(1);\n\t\t++game.counter[1];/" moves.c
# 3. in Calculation una base già piena accetta una quattordicesima carta.
sed -i "s/return RANK(game.cards\[src\]) + 1 == order\[dst&3\]\[CARDS_ON_PILE(dst)\];/return CARDS_ON_PILE(dst) < 13 \&\& RANK(game.cards[src]) + 1 == order[dst\&3][CARDS_ON_PILE(dst)];/" r_Calculatio.c
grep -q "long args\[NARGS\];" loadsave.c
grep -q -- "--game.counter\[1\];" moves.c
grep -q "++game.counter\[1\];" moves.c
grep -q "CARDS_ON_PILE(dst) < 13" r_Calculatio.c

gcc -std=gnu89 -O2 -fcommon -w -D_DEFAULT_SOURCE -DNO_CUSERID -DSCOREFILE='"/dev/null"' \
    -DXPATLIBDIR='"/nonexistent"' -DLIBDIR='"/nonexistent"' -I. -o "$W/oracolo" \
    oracolo.c rules.c moves.c hints.c util.c commands.c loadsave.c messages.c layout.c r_*.c -lm
echo "$W/oracolo"
