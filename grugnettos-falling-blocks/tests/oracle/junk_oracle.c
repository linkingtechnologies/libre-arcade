/* SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Runs the original's board.c and shapes.c with its own random generator on a
 * list of commands, junk from an opponent included, and prints the board when
 * asked. StartNewPiece is taken from game.c by tests/oracle/junk.mjs.
 */
#define NOEXT
#include "netris.h"
#include <stdio.h>
#include <stdlib.h>

void InitScreen(int scr) {}
void CleanupScreen(int scr) {}
void PlotBlock(int scr, int y, int x, BlockType type) {}
void PlotUnderline(int scr, int x, int flag) {}
void RobotCmd(int flush, char *format, ...) {}
void RobotTimeStamp(void) {}

extern int StartNewPiece(int scr, Shape *shape);

static int over;

static void show(int lines)
{
	int y, x, top = 0;

	for (y = 0; y < boardHeight[0]; ++y)
		for (x = 0; x < boardWidth[0]; ++x)
			if (board_at(0, y, x))
				top = y + 1;
	printf("%d %d %d %d", curY[0], curX[0], lines, over);
	for (y = 0; y < top; ++y) {
		printf(" ");
		for (x = 0; x < boardWidth[0]; ++x) {
			int v = board_at(0, y, x);
			/* 'a' is 1, 'A' the same colour still falling. */
			putchar(!v ? '.' : v > 0 ? 'a' + v - 1 : 'A' - v - 1);
		}
	}
	printf("\n");
}

int main(int argc, char **argv)
{
	FILE *in = fopen(argv[1], "r");
	char command[16];
	int number, lines = 0;

	while (in && fscanf(in, "%15s", command) == 1) {
		if (command[0] == 'G') {
			if (fscanf(in, "%d", &number) != 1)
				return 1;
			CleanBoard(0);
			InitBoard(0);
			SRandom(number);
			over = 0;
			lines = 0;
			StartNewPiece(0, ChooseOption(stdOptions));
		} else if (command[0] == 'J') {
			if (fscanf(in, "%d", &number) != 1)
				return 1;
			if (!over)
				InsertJunk(0, number, Random(0, boardWidth[0]));
		} else if (command[0] == '?') {
			show(lines);
		} else if (!over) {
			switch (command[0]) {
			case 'R': RotatePiece(0); break;
			case 'L': MovePiece(0, 0, -1); break;
			case 'r': MovePiece(0, 0, 1); break;
			case 'D': DropPiece(0); break;
			case 'A':
				if (!MovePiece(0, -1, 0)) {
					FreezePiece(0);
					lines += ClearFullLines(0);
					over = !StartNewPiece(0, ChooseOption(stdOptions));
				}
				break;
			}
		}
	}
	return 0;
}
