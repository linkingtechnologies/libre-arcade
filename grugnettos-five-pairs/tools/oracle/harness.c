/* SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Oracle harness: links the unmodified object files of Pente 2.2.5.
 * Reads queries "seed level moves" from stdin (moves as a1,b2,... or "-") and
 * answers with the position after the moves and the computer's choice:
 *   board(361 chars) captures0 captures1 gameover move next-random
 * level 0 asks for the position only. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "pente.h"
#include "comp/comp.h"

Rnd *pe_rnd;
Clp *pe_clp;
void pe_output_vars(void) {}

int main(void) {
  static char moves[4000];
  unsigned seed;
  int level;

  while (scanf("%u %d %3999s", &seed, &level, moves) == 3) {
    pl_t game;
    int x, y;
    char name[16] = "-";
    bd_t *board;

    pl_init(&game);
    if (strcmp(moves, "-"))
      pl_str_game(moves, &game);
    board = pl_board(&game);
    for (y = 0; y < 19; ++y)
      for (x = 0; x < 19; ++x) {
        unsigned v = board->grid[bd_xy_loc(x, y)];
        putchar(BD_EMPTYP(v) ? '.' : '0' + v);
      }
    printf(" %u %u %u", board->captures[0], board->captures[1], board->gameover);
    pe_rnd = rnd_create(seed);
    if (level > 0)
      bd_loc_str(comp_noSpawnGetMove(&game, level), name);
    printf(" %s %d\n", name, rnd_int32(pe_rnd));
    fflush(stdout);
    rnd_destroy(pe_rnd);
  }
  return 0;
}
