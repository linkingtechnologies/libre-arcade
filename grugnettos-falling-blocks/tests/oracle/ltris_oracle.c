/* SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Asks LTris's cpu.c, unchanged and included here so that its private functions
 * can be called, what it does with each board and piece read from stdin:
 * a piece id and 200 characters, top row first. ltris.h and list.h are stand-ins
 * written by ltris.mjs; bowl_init_block_masks() is cut out of bowl.c.
 */

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "cpu.c"
#include "masks.c"

Block_Mask block_masks[BLOCK_COUNT];
Config config = {1};

int main(int argc, char **argv) {
  static CPU_Data data;
  char board[201];
  int piece, i, j, x, rot, y, n;

  if (argc < 2 || !freopen(argv[1], "r", stdin))
    return 2;
  bowl_init_block_masks();
  while (scanf("%d %200s", &piece, board) == 2) {
    memset(&data, 0, sizeof(data));
    data.style = CS_NORMAL;
    data.bowl_w = 10;
    data.bowl_h = 20;
    data.piece_id = piece;
    data.hold_id = -1;
    for (i = 0; i < 10; i++)
      for (j = 0; j < 20; j++)
        data.original_bowl[i][j] = board[j * 10 + i] == '#';
    /* bowl_compute_cpu_dest(), normal style */
    data.base_scores.lines = 13;
    data.base_scores.holes = -28;
    data.base_scores.slope = -2;
    data.base_scores.abyss = -7;
    data.base_scores.block = -4;
    data.base_scores.clear = 16;

    printf("{\"places\":[");
    data.piece = &block_masks[piece];
    n = 0;
    for (rot = 0; rot < 4; rot++)
      for (x = -4; x < 14; x++) {
        CPU_Eval eval;
        cpu_reset_bowl(&data);
        if (!cpu_insert_piece(&data, x, rot, &y))
          continue;
        memset(&eval, 0, sizeof(eval));
        cpu_analyze_bowl(&data, &eval);
        printf("%s[%d,%d,%d,%d]", n++ ? "," : "", x, rot, y, eval.score);
      }
    cpu_analyze_data(&data);
    printf("],\"pick\":[%d,%d,%d,%d]}\n", data.result.x, data.result.rot, data.result.y, data.result.score);
  }
  return 0;
}
