/* SPDX-FileCopyrightText: 2026 Libre Arcade contributors
   SPDX-License-Identifier: GPL-3.0-or-later

   Oracolo: fa giocare il motore C di XPat2 1.07 con mosse scelte a caso e
   stampa, passo per passo, che cosa ha fatto e in che stato si trova. La
   versione JavaScript rifà le stesse azioni e confronta (tools/traccia.mjs).

   Su stdin, una partita per riga:
     passi semeAzioni seme decks slots faceup facedown jokers tmps p0 p1 p2 p3 nome
   (-1 = valore standard). */
#include <stdint.h>
#include "xpatgame.h"

extern struct rules *rulepool[];

/* ---- interfaccia vuota ---- */
void cmd_LeavePat(void) {}
void cmd_Layout(void) {}
void cmd_MinWindow(void) {}
void cmd_PreferredWindow(void) {}
void cmd_Cancel(void) {}
void cmd_Confirm(void) {}
void obtain_current_geometry(void) {}
void flush_display(void) {}
void move_card_data(Cardindex d, Cardindex s) { game.cards[d] = game.cards[s]; game.visible[d] = game.visible[s]; }
void draw_pileupdate(Pileindex p, int d) { (void)p; (void)d; }
void new_rules_notify(void) {}
void new_rules_coming(void) {}
void win_game(void) {}
void refresh_screen(void) {}
void show_arrow(int m) { (void)m; }
void show_mark(boolean m) { (void)m; }
static int giro_completo;
void show_message(const char *f, ...) { if (f == TXT_WRAPPING || f == TXT_NOHINTS) giro_completo = 1; }
void request_confirm(void (*f)(void), const char *p) { (void)f; (void)p; }

static uint32_t sorte;
static int a_caso(int n) {
    sorte ^= sorte << 13;
    sorte ^= sorte >> 17;
    sorte ^= sorte << 5;
    return (int)(sorte % (uint32_t)n);
}

static uint32_t h;
static void mescola(long v) { h = (h ^ (uint32_t)v) * 16777619u; }

static uint32_t stato(void) {
    int i;
    h = 2166136261u;
    for (i = 0; i <= game.numpiles; ++i) mescola(game.ind[i]);
    for (i = 0; i < rules.numcards; ++i) { mescola(game.cards[i]); mescola(game.visible[i] != 0); }
    for (i = 0; i < 4; ++i) mescola(game.counter[i]);
    mescola(game.cheat_count);
    mescola(game.n_moves);
    mescola(game.move_ptr);
    mescola(game.stored_moves);
    mescola(game.finished != 0);
    mescola(game.bookmark);
    return h;
}

/* tutte le mosse accettate: (carta sorgente, mazzetto di destinazione) */
static struct { int s, d; } lecite[40000];
static int cerca_lecite(void) {
    int p, c, d, n = 0;
    for (p = 0; p < game.numpiles; ++p) {
        c = maxsequence(p, INDEX_OF_FIRST_CARD(p));
        if (c < 0) continue;
        for (; c <= INDEX_OF_LAST_CARD(p); ++c)
            for (d = 0; d < game.numpiles; ++d)
                if (d != p && move_valid(c, d)) { lecite[n].s = c; lecite[n].d = d; ++n; }
    }
    return n;
}

static int prossimo_suggerimento(void) {
    giro_completo = 0;
    game.srcind = UNSELECTED;
    cmd_NextHint();
    return !giro_completo && game.arrow_srcind >= 0;
}

static void riga_di_stato(const char *azione, int a, int b, int esito) {
    int i, n;
    uint32_t s = stato(), l;
    n = cerca_lecite();
    h = 2166136261u;
    for (i = 0; i < n; ++i) { mescola(lecite[i].s); mescola(lecite[i].d); }
    l = h;
    printf("%s %d %d %d %08x %d %08x %d ", azione, a, b, esito, (unsigned)s,
           n, (unsigned)l, rules.score ? (*rules.score)() : 0);
    cmd_ResetHints();
    for (i = 0; i < 300 && prossimo_suggerimento(); ++i)
        printf("%d:%d,", game.arrow_srcind, game.arrow_dstpile);
    cmd_ResetHints();
    printf("\n");
}

static void un_passo(void) {
    int tiro = a_caso(100), n, p, c, i, prima;
    if (tiro < 50) {
        n = cerca_lecite();
        if (n) {
            i = a_caso(n);
            c = lecite[i].s;
            p = lecite[i].d;
            store_move(do_move(c, p));
            riga_di_stato("M", c, p, 1);
            return;
        }
        tiro = 50;
    }
    if (tiro < 62) {
        prima = game.move_ptr;
        cmd_DealCards();
        riga_di_stato("D", 0, 0, game.move_ptr != prima);
    } else if (tiro < 72) {
        i = undo_move();
        riga_di_stato("U", 0, 0, i);
    } else if (tiro < 78) {
        i = redo_move();
        riga_di_stato("R", 0, 0, i);
    } else if (tiro < 86) {
        p = a_caso(game.numpiles);
        c = EMPTY(p) ? 0 : INDEX_OF_FIRST_CARD(p) + a_caso(CARDS_ON_PILE(p));
        i = maxsequence(p, c);
        i = i >= 0 ? generic_automove(i) != 0 : 0;
        riga_di_stato("C", p, c, i);
    } else if (tiro < 89) {
        p = a_caso(game.numpiles);
        i = move_to_stack(p);
        riga_di_stato("B", p, 0, i);
    } else if (tiro < 91) {
        i = all_to_stack();
        riga_di_stato("T", 0, 0, i);
    } else if (tiro < 95) {
        int su = a_caso(2), fatto = 0;
        p = FIRST_SLOT + a_caso(rules.numslots);
        c = EMPTY(p) ? 0 : INDEX_OF_FIRST_CARD(p) + a_caso(CARDS_ON_PILE(p));
        for (i = 0; i < 4; ++i)
            if (rules.paramstring[i] == TXTI_ROTATE && rules.param[i] > game.counter[i]
                && !EMPTY(p) && game.visible[c]) {
                store_move(su ? RotateUp(c) : RotateDown(c));
                fatto = 1;
                break;
            }
        riga_di_stato("O", c, su, fatto);
    } else if (tiro < 96) {
        cmd_DropBookmark();
        riga_di_stato("K", 0, 0, 1);
    } else if (tiro < 97) {
        cmd_GotoBookmark();
        riga_di_stato("G", 0, 0, 1);
    } else if (tiro < 98) {
        cmd_RestartGame();
        riga_di_stato("I", 0, 0, 1);
    } else {
        for (i = 0; i < 30; ++i) {
            cmd_ResetHints();
            if (!prossimo_suggerimento()) break;
            cmd_DoHint();
        }
        riga_di_stato("W", 0, 0, i);
    }
}

int main(void) {
    char nome[64];
    long seme;
    unsigned semeAzioni;
    int passi, o[10];
    while (scanf("%d %u %ld %d %d %d %d %d %d %d %d %d %d %63[^\n]", &passi, &semeAzioni, &seme,
                 &o[0], &o[1], &o[2], &o[3], &o[4], &o[5], &o[6], &o[7], &o[8], &o[9], nome) == 14) {
        int i;
        printf("# %d %u %ld %d %d %d %d %d %d %d %d %d %d %s\n", passi, semeAzioni, seme,
               o[0], o[1], o[2], o[3], o[4], o[5], o[6], o[7], o[8], o[9], nome);
        new_rules(nome, o[0], o[1], o[2], o[3], o[4], o[5], o[6], o[7], o[8], o[9]);
        game.graphic = False;
        newgame(seme);
        sorte = semeAzioni * 2654435761u + 1u;
        riga_di_stato("N", 0, 0, 1);
        for (i = 0; i < passi; ++i) un_passo();
        fflush(stdout);
    }
    return 0;
}
