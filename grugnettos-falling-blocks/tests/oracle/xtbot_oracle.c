/* SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Runs xtbot's own code on generated boards and games and prints what it says,
 * as JSON. xtbot.c (with -Dmain=xtbot_main) and decide.c are compiled
 * unchanged; only my_rand() is redirected (-Wl,--wrap=my_rand), so that every
 * choice decide() can make among equal ratings can be asked for.
 *
 *   xtbot_oracle <seed> <boards> <games> <pieces per game>
 *
 * Built and run by xtbot.mjs.
 */

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "xtbot.h"
#include "decide.h"

extern int eval(int xx, int yy, int rotation);

static unsigned int choice;

unsigned int __wrap_my_rand(void) {
  return choice;
}

static unsigned long long state;

static int below(int n) {
  state = state * 6364136223846793005ULL + 1442695040888963407ULL;
  return (int)((state >> 33) % (unsigned long long)n);
}

static void clear_pit(void) {
  int i, j;
  for (i = 0; i < 20; i++)
    for (j = 0; j < 10; j++)
      pit[i][j] = EMPTY;
}

static int full(int row) {
  int j;
  for (j = 0; j < 10; j++)
    if (pit[row][j] == EMPTY)
      return 0;
  return 1;
}

/* Columns of random height with random holes; some boards are high, some have
 * rows one cell short of full. No row is full, as in a game. */
static void random_board(int number) {
  int i, j, height, top, holes;

  clear_pit();
  top = number % 5 == 0 ? 20 : 1 + below(14);
  holes = below(35);
  for (j = 0; j < 10; j++) {
    height = below(top);
    for (i = 20 - height; i < 20; i++)
      if (below(100) >= holes)
        pit[i][j] = 0;
  }
  if (number % 3 == 0) {
    int rows = 1 + below(4), gap = below(10);
    for (i = 20 - rows; i < 20; i++)
      for (j = 0; j < 10; j++)
        pit[i][j] = j == gap ? EMPTY : 0;
  }
  for (i = 0; i < 20; i++)
    if (full(i))
      pit[i][below(10)] = EMPTY;
}

static void print_pit(void) {
  int i, j;
  printf("[");
  for (i = 0; i < 20; i++) {
    printf("%s\"", i ? "," : "");
    for (j = 0; j < 10; j++)
      putchar(pit[i][j] == EMPTY ? '.' : '#');
    printf("\"");
  }
  printf("]");
}

/* The loop of decide(), calling xtbot's own fits, put and eval. */
static void print_candidates(int piece) {
  int x, rot, y, n = 0, v;

  printf("[");
  for (x = -3; x <= 6; x++) {
    for (rot = 0; rot < rotations[piece]; rot++) {
      y = 3;
      if (!fits(piece, rot, x, y))
        continue;
      while (fits(piece, rot, x, ++y));
      if (sticksout(piece, rot, x, --y))
        continue;
      put(piece, rot, x, y, CURRENT);
      v = eval(x, y, rot);
      remove(piece, rot, x, y);
      printf("%s[%d,%d,%d,%d]", n++ ? "," : "", x, rot, y, v);
    }
  }
  printf("]");
}

/* Everything decide() answers as my_rand() goes through 0, 1, 2 ... */
static void print_picks(int piece) {
  int x, y, rot, first_x = 0, first_y = 0, first_rot = 0;

  printf("[");
  for (choice = 0;; choice++) {
    decide(piece, 3, -3, 6, &x, &y, &rot);
    if (choice && x == first_x && y == first_y && rot == first_rot)
      break;
    if (!choice) {
      first_x = x;
      first_y = y;
      first_rot = rot;
    }
    printf("%s[%d,%d,%d]", choice ? "," : "", x, rot, y);
    if (x == -1 && y == -1 && rot == -1)
      break;
  }
  printf("]");
  choice = 0;
}

/* xtbot's own -test game on an empty pit, always taking the first of equal
 * ratings. fallines() is private to xtbot.c, so full rows are removed here. */
static void print_game(int pieces) {
  int n, piece, x, y, rot, i, j, k;

  clear_pit();
  printf("[");
  for (n = 0; n < pieces; n++) {
    piece = below(7);
    if (!fits(piece, 0, 2, 3))
      break;
    decide(piece, 3, -3, 6, &x, &y, &rot);
    if (x == -1 && y == -1 && rot == -1)
      break;
    printf("%s[%d,%d,%d,%d]", n ? "," : "", piece, x, rot, y);
    put(piece, rot, x, y, piece);
    for (i = 0; i < 20; i++) {
      if (!full(i))
        continue;
      for (k = i; k > 0; k--)
        for (j = 0; j < 10; j++)
          pit[k][j] = pit[k - 1][j];
      for (j = 0; j < 10; j++)
        pit[0][j] = EMPTY;
    }
  }
  printf("]");
}

int main(int argc, char **argv) {
  int boards, games, pieces, n, piece;

  if (argc != 5)
    return 2;
  state = strtoull(argv[1], NULL, 10);
  boards = atoi(argv[2]);
  games = atoi(argv[3]);
  pieces = atoi(argv[4]);

  printf("{\"boards\":[");
  for (n = 0; n < boards; n++) {
    random_board(n);
    piece = below(7);
    printf("%s\n{\"piece\":%d,\"pit\":", n ? "," : "", piece);
    print_pit();
    printf(",\"candidates\":");
    print_candidates(piece);
    printf(",\"picks\":");
    print_picks(piece);
    printf("}");
  }
  printf("],\n\"games\":[");
  for (n = 0; n < games; n++) {
    printf("%s\n", n ? "," : "");
    print_game(pieces);
  }
  printf("]}\n");
  return 0;
}
