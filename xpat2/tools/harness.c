/* M0 analysis harness: drives the unmodified XPat2 1.07 engine without X11.
   The interface functions the engine expects are empty stubs. */
#include "xpatgame.h"
#include <unistd.h>
#include <sys/wait.h>

extern struct rules *rulepool[];

/* ---- interface stubs ---- */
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
static int wrapped;
void show_message(const char *f, ...) { if (f == TXT_WRAPPING || f == TXT_NOHINTS) wrapped = 1; }
void request_confirm(void (*f)(void), const char *p) { (void)f; (void)p; }

/* one step through the hint list; 0 when it wraps or is empty */
static int next_hint(void) {
    wrapped = 0; game.srcind = UNSELECTED; cmd_NextHint();
    return !wrapped && game.arrow_srcind >= 0;
}

static void start(const char *name, long seed) {
    new_rules(name, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1);
    newgame(seed);
}

static int with_counter = 1;
static unsigned long long state(void) {
    unsigned long long h = 1469598103934665603ULL;
    int i;
#define MIX(v) (h = (h ^ (unsigned long long)(v)) * 1099511628211ULL)
    for (i = 0; i <= game.numpiles; ++i) MIX(game.ind[i]);
    for (i = 0; i < rules.numcards; ++i) { MIX(game.cards[i]); MIX(game.visible[i] != 0); }
    if (with_counter) MIX(game.counter[1]);
    return h;
}

/* every move the rules accept, one per (source card, destination pile) */
static int legal(int *to_tmp, int *to_empty) {
    Cardindex c; Pileindex d; int n = 0;
    *to_tmp = *to_empty = 0;
    for (c = 0; c < rules.numcards; ++c) {
	Pileindex s = getpile(c);
	Cardindex top = maxsequence(s, INDEX_OF_FIRST_CARD(s));
	if (top < 0 || c < top || !game.visible[c]) continue;
	for (d = 0; d < game.numpiles - 1; ++d) {
	    if (d == s || !move_valid(c, d)) continue;
	    ++n;
	    if (game.piletype[d] == Tmp) ++*to_tmp;
	    else if (game.piletype[d] == Slot && EMPTY(d)) ++*to_empty;
	}
    }
    return n;
}

#define SEEN 8192
static unsigned long long seen[SEEN];
static int nseen;
static int was_seen(unsigned long long h) {
    int i;
    for (i = 0; i < nseen; ++i) if (seen[i] == h) return 1;
    return 0;
}
static void mark(void) { if (nseen < SEEN) seen[nseen++] = state(); }

/* Follow the game's own hints (best first), never returning to a state already
   visited; deal when no hint leads anywhere new. */
static int greedy(int *moves, int *deals) {
    nseen = 0; *moves = *deals = 0; mark();
    while (*moves + *deals < 3000 && !game.finished) {
	int tried = 0, done = 0;
	cmd_ResetHints();
	while (tried++ < 300) {
	    Cardindex s; Pileindex d;
	    if (!next_hint()) break;
	    s = game.arrow_srcind; d = game.arrow_dstpile;		/* list exhausted or empty */
	    store_move(do_move(s, d));
	    if (!was_seen(state())) { done = 1; ++*moves; mark(); break; }
	    undo_move();
	    /* rebuild the list and skip what was already tried */
	    { int k; cmd_ResetHints(); for (k = 0; k < tried; ++k) next_hint(); }
	}
	if (done) continue;
	{
	    int before = game.move_ptr;
	    game.srcind = UNSELECTED;
	    cmd_DealCards();
	    if (game.move_ptr == before) break;
	    if (was_seen(state())) break;
	    ++*deals; mark();
	}
    }
    return game.finished;
}

static const char *card(int i) {
    static char b[8][4]; static int k;
    k = (k + 1) & 7;
    if (!game.visible[i]) return "##";
    sprintf(b[k], "%c%c", "A23456789TJQK"[RANK(game.cards[i])], "cshd"[SUIT(game.cards[i])]);
    return b[k];
}

/* brute force: any legal move that reaches a new state, foundations first */
static int brute(void) {
    int steps = 0; nseen = 0; mark();
    while (steps++ < 3000 && !game.finished) {
	int pass, done = 0; Cardindex c; Pileindex d;
	for (pass = 0; pass < 2 && !done; ++pass)
	    for (c = 0; c < rules.numcards && !done; ++c) {
		Pileindex s = getpile(c);
		Cardindex top = maxsequence(s, INDEX_OF_FIRST_CARD(s));
		if (top < 0 || c < top || !game.visible[c] || IS_STACK(s)) continue;
		for (d = 0; d < game.numpiles - 1 && !done; ++d) {
		    if (d == s || IS_STACK(d) != (pass == 0) || !move_valid(c, d)) continue;
		    store_move(do_move(c, d));
		    if (!was_seen(state())) { done = 1; mark(); } else undo_move();
		}
	    }
	if (!done) {
	    int before = game.move_ptr; game.srcind = UNSELECTED; cmd_DealCards();
	    if (game.move_ptr == before || was_seen(state())) break;
	    mark();
	}
    }
    return game.finished;
}

int main(int argc, char **argv) {
    int r, games = argc > 2 ? atoi(argv[2]) : 200;
    const char *mode = argc > 1 ? argv[1] : "info";
    for (r = 0; rulepool[r]; ++r) {
	const char *name = rulepool[r]->shortname;
	if (!strcmp(mode, "info")) {
	    int i, p, up = 0, tt, te, n;
	    start(name, 1);
	    for (i = 0; i < rules.numcards; ++i) up += game.visible[i] != 0;
	    printf("%s | decks %d cards %d stacks %d slots %d tmps %d faceup %d facedown %d p=%d,%d,%d,%d custom=0x%x visible %d\n", name, rules.numdecks,
		rules.numcards, rules.numstacks, rules.numslots, rules.numtmps, rules.faceup, rules.facedown,
		rules.param[0], rules.param[1], rules.param[2], rules.param[3], rules.customizable, up);
	    printf("  piles:");
	    for (p = 0; p < game.numpiles; ++p) printf(" %c%d", "SLUDT"[game.piletype[p]], CARDS_ON_PILE(p));
	    printf("\n  seed1:");
	    for (p = 0; p < game.numpiles && p < 14; ++p) if (!EMPTY(p)) printf(" [%d %s]", p, card(INDEX_OF_LAST_CARD(p)));
	    n = legal(&tt, &te);
	    { int h = 0; cmd_ResetHints(); while (h < 300 && next_hint()) ++h;
	      printf("\n  legal %d (to tmp %d, to empty slot %d), hints %d\n", n, tt, te, h); }
	} else if (!strcmp(mode, "brute")) {
	    long seed; int won = 0;
	    for (seed = 1; seed <= games; ++seed) { start(name, seed); won += brute(); }
	    printf("%-18s brute-force greedy: won %d of %d\n", name, won, games);
	} else {
	    long seed; int won = 0, bad_undo = 0, bad_redo = 0, bad_load = 0, only_counter = 0, stuck_legal = 0, tm = 0, td = 0;
	    for (seed = 1; seed <= games; ++seed) {
		int m, d, tt, te, ptr; unsigned long long a, b, a_cards;
		start(name, seed);
		a = state(); with_counter = 0; a_cards = state(); with_counter = 1;
		won += greedy(&m, &d); tm += m; td += d;
		b = state(); ptr = game.move_ptr;
		if (!game.finished && legal(&tt, &te) > 0) ++stuck_legal;
		if (seed <= 20) {
		    unsigned long long after;
		    save_game("/tmp/xp-m0.sav");
		    cmd_RestartGame(); if (state() != a) { ++bad_undo; with_counter = 0; if (state() == a_cards) ++only_counter; with_counter = 1; }
		    jumpto_movenr(ptr); after = state(); if (after != b) ++bad_redo;
		    { int st = 0; if (!fork()) {
			start(name, seed + 100000);
			load_game("/tmp/xp-m0.sav");
			_exit(state() != b); }
		      wait(&st); if (st) ++bad_load; }
		}
	    }
	    printf("%-18s games %d won %d avg_moves %.1f avg_deals %.1f stopped_with_legal_moves %d | undo_fail %d (counter only %d) redo_fail %d load_fail %d\n",
		name, games, won, (double)tm / games, (double)td / games, stuck_legal, bad_undo, only_counter, bad_redo, bad_load);
	}
	fflush(stdout);
    }
    return 0;
}
