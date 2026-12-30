/* Drives the original MaitreTarot server (game.c + rules.c, unmodified) with
   in-process players. Sockets, threads and GLib are replaced by stand-ins. */
#include <sys/types.h>
#include <sys/socket.h>
#include <netinet/in.h>
#include "defs.h"
static game_t *G;
static void *harness_malloc(size_t n) { void *m = calloc(1, n); if (n == sizeof(game_t)) G = m; return m; }
#undef g_malloc
#define g_malloc(n) harness_malloc(n)
#include "game.c"
#undef printf

static unsigned long seed_state = 1;
static unsigned long rnd(unsigned long n) {   /* separate from rand(), which the original reseeds */
  seed_state = seed_state * 6364136223846793005UL + 1442695040888963407UL; return (seed_state >> 33) % n; }
static int fixed_time = 1;
time_t harness_time(time_t *t) { if (t) *t = fixed_time; return fixed_time; }

int harness_accept(int s, struct sockaddr *a, socklen_t *l) { return 3; }
gint libmt_make_server(guint16 port) { return 3; }
libmt_channels_set_t *libmt_channels_set_new(int sock) { return NULL; }
int libmt_channels_set_channel_has_error(libmt_channels_set_t *c, int id) { return 0; }
gpointer player_thread(gpointer p) { return NULL; }

static int taker_bid = LIBMT_BID_PRISE, table_passes = 0;
static int hand[4][24], hand_n[4];
static long discards_seen, rejected;

static int eligible(int c) { return !(c < TRUMP && c % 14 == 13) && c < TRUMP; }

void my_wait(gint us) {
  int p, i, j;
  if (!G) return;
  for (p = 0; p < 4; p++) {
    player_t *pl = G->players[p];
    if (!pl || pl->ready == MT_PLAYER_READY_NO || pl->ready == MT_PLAYER_READY_CLOSED) continue;
    switch (pl->ready) {
    case MT_PLAYER_READY_DILL_CARDS:
      for (i = 0; i < 18; i++) hand[p][i] = pl->card[i];
      hand_n[p] = 18; break;
    case MT_PLAYER_READY_GET_BID:
      pl->bid[p] = (p == 0 && !table_passes) ? taker_bid : LIBMT_BID_PASSE; break;
    case MT_PLAYER_READY_GET_CHIEN: {       /* discard six legal cards at random */
      int all[24], n = 0, out = 0;
      for (i = 0; i < hand_n[p]; i++) all[n++] = hand[p][i];
      for (i = 0; i < 6; i++) all[n++] = G->chien[i];
      while (out < 6) { j = rnd(n); if (all[j] >= 0 && eligible(all[j])) { pl->chien[out++] = all[j]; all[j] = -1; } }
      for (i = 0, j = 0; i < n; i++) if (all[i] >= 0) hand[p][j++] = all[i];
      hand_n[p] = j; discards_seen++; break; }
    case MT_PLAYER_READY_WAIT_FOR_TURN_CARD: /* like the dolphin: a random card of the hand */
      i = rnd(hand_n[p]); pl->turn_card = hand[p][i]; break;
    case MT_PLAYER_READY_SEND_NOK_FOR_CARD: rejected++; break;
    case MT_PLAYER_READY_SEND_OK_FOR_CARD:
      for (i = 0; i < hand_n[p]; i++) if (hand[p][i] == pl->turn_card) { hand[p][i] = hand[p][--hand_n[p]]; break; }
      break;
    case MT_PLAYER_READY_ACK_REPLAY: pl->is_ok_to_play_again = 0; break;
    default: break;
    }
    pl->ready = MT_PLAYER_READY_NO;
  }
}

/* French rules, written independently, to compare with rule_check */
static int ref_legal(const int *h, int n, const int *turn, int leader, int me, int c) {
  int i, k, led = -1, top = -1, has_suit = 0, has_trump = 0, has_higher = 0;
  if (c == FOOL || me == leader) return 1;
  for (k = 0; k < 4; k++) { i = (leader + k) % 4; if (turn[i] >= 0 && turn[i] != FOOL) { led = turn[i]; break; } }
  if (led < 0) return 1;
  for (i = 0; i < 4; i++) if (turn[i] >= TRUMP && turn[i] != FOOL && turn[i] > top) top = turn[i];
  for (i = 0; i < n; i++) {
    if (h[i] < TRUMP && led < TRUMP && h[i] / 14 == led / 14) has_suit = 1;
    if (h[i] >= TRUMP && h[i] != FOOL) { has_trump = 1; if (h[i] > top) has_higher = 1; } }
  if (led < TRUMP && has_suit) return c < TRUMP && c / 14 == led / 14;
  if (has_trump) return c >= TRUMP && (!has_higher || c > top);
  return 1;
}

static void rules_compare(long tricks_wanted) {
  static game_t g; long t, checks = 0, wrong_accept = 0, wrong_reject = 0, king = 0, other = 0, winner_diff = 0;
  for (t = 0; t < tricks_wanted; t++) {
    int deck[78], h[4][24], n[4], turn[4] = {-1, -1, -1, -1}, i, k, leader = rnd(4), size = 1 + rnd(18);
    for (i = 0; i < 78; i++) { deck[i] = i; g.card_status[i] = -1; }
    for (i = 77; i > 0; i--) { k = rnd(i + 1); int x = deck[i]; deck[i] = deck[k]; deck[k] = x; }
    for (k = 0; k < 4; k++) { n[k] = size; for (i = 0; i < size; i++) { h[k][i] = deck[k * size + i]; g.card_status[h[k][i]] = k; } }
    for (k = 0; k < 4; k++) {
      int me = (leader + k) % 4, legal[24], nl = 0;
      for (i = 0; i < n[me]; i++) {
        GError *e = NULL; int c = h[me][i];
        int ours = ref_legal(h[me], n[me], turn, leader, me, c);
        int theirs = rule_check(&g, leader, c, me, turn, &e);
        checks++;
        if (ours) legal[nl++] = c;
        if (ours == theirs) continue;
        if (theirs) wrong_accept++; else wrong_reject++;
        { int j, led = -1, only_king = 0, more = 0;
          for (j = 0; j < 4; j++) { int s = turn[(leader + j) % 4]; if (s >= 0 && s != FOOL) { led = s; break; } }
          if (led >= 0 && led < TRUMP) for (j = 0; j < n[me]; j++) if (h[me][j] < TRUMP && h[me][j] / 14 == led / 14) { if (h[me][j] % 14 == 13) only_king = 1; else more = 1; }
          if (theirs && only_king && !more) king++; else other++; }
      }
      turn[me] = legal[rnd(nl)];
    }
    { int j, lead = leader, best, w;           /* reference trick winner */
      if (turn[lead] == FOOL) lead = (lead + 1) % 4;
      w = lead; best = turn[lead];
      for (j = 0; j < 4; j++) { int c = turn[j]; if (c == FOOL || j == w) continue;
        if (c >= TRUMP ? (best < TRUMP || c > best) : (best < TRUMP && c / 14 == best / 14 && c > best)) { best = c; w = j; } }
      if (rule_compute_winner(&g, leader, turn) != w) winner_diff++; }
  }
  fprintf(stdout, "rules: %ld tricks, %ld card checks; accepted but illegal %ld, refused but legal %ld; "
          "explained by the lone King %ld, unexplained %ld; trick winner differs %ld\n",
          tricks_wanted, checks, wrong_accept, wrong_reject, king, other, winner_diff);
}

static void shuffle_quality(void) {
  int s, i, deck[78]; long same = 0, adj = 0, runs = 2000;
  for (s = 1; s <= runs; s++) { fixed_time = s; deck_shuffle(deck);
    for (i = 0; i < 78; i++) { same += deck[i] == i; if (i) adj += deck[i] == deck[i - 1] + 1; } }
  fprintf(stdout, "shuffle: %.1f of 78 cards stay in place, %.1f of 77 neighbours stay in sequence (a fair shuffle: about 1 and 1)\n",
          (double)same / runs, (double)adj / runs);
}

static void full_games(long hands, int bid) {
  long h, scored = 0, with_discard = 0, lost_points = 0, flips = 0, i;
  taker_bid = bid; table_passes = 0; discards_seen = rejected = 0;
  for (h = 0; h < hands; h++) {
    fixed_time = 1000 + h;
    init_hand(G);
    if (dill_cards(G) || bills(G) != 1) { fprintf(stderr, "no contract\n"); exit(1); }
    if (manage_chien(G) || play_game(G)) exit(1);
    compute_scores(G);
    scored++;
    int score = G->players[0]->all_scores[2], oud = G->players[0]->all_scores[3];
    int ref = oud == 0 ? 56 : oud == 1 ? 51 : oud == 2 ? 41 : 36;
    int lost = 0, n_lost = 0;
    for (i = 0; i < 78; i++) if (G->card_status[i] == 5) { lost += G->card_value[i]; n_lost++; }
    if (n_lost) { with_discard++; lost_points += lost - n_lost / 2; if ((score >= ref) != (score + lost - n_lost / 2 >= ref)) flips++; }
  }
  fprintf(stdout, "games, bid %d: %ld played to the end, %ld discards, %ld cards refused; discard left uncounted in %ld, "
          "%.1f points lost on average, win/loss changed in %ld\n", bid, scored, discards_seen, rejected, with_discard,
          with_discard ? (double)lost_points / with_discard : 0.0, flips);
}

int main(void) {
  long i, passed = 0;
  game_new(0);            /* the original handshake; my_wait plays the clients */
  shuffle_quality();
  rules_compare(200000);
  full_games(500, LIBMT_BID_PRISE);
  full_games(500, LIBMT_BID_GARDE);
  full_games(200, LIBMT_BID_SANS);
  table_passes = 1;                             /* four dolphins: they always pass */
  for (i = 0; i < 1000; i++) { fixed_time = 5000 + i; init_hand(G); dill_cards(G); if (bills(G) != 1) passed++; }
  fprintf(stdout, "four dolphin players: %ld of 1000 deals passed out\n", passed);
  return 0;
}
