/*
 * SPDX-FileCopyrightText: 2026 Libre Arcade contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Asks the original library what happens, so the JavaScript port can be compared with it.
 * Linked against libhnefatafl and libhnefatafl_aim, built from the untouched sources.
 *
 * usage: oracle RULEFILE SEED PLIES DEPTH AI_EVERY OPENING
 *
 * It plays one game and prints, for each position:
 *   S turn over winner pieces          the board (one character per square, '0' + piece bit)
 *   L pos dest pos dest ...            every legal move, in the order the program lists them
 *   A depth pos dest                   what the computer would play (every AI_EVERY plies)
 *   M pos dest                         the move played
 * The first OPENING moves and, when DEPTH is 0, all moves are picked at random (seeded), with a
 * liking for captures, for moving the king and for going back and forth, to reach the rare rules.
 * When DEPTH is not 0, the computer plays both sides after the opening.
 */
#include <stdio.h>
#include <stdlib.h>

#include "board.h"
#include "game.h"
#include "listm.h"
#include "listmh.h"
#include "rread.h"
#include "aiminimax.h"
#include "algorithm.h"

static unsigned long long state;

static unsigned int
rnd (unsigned int n)
{
	state = state * 6364136223846793005ULL + 1442695040888963407ULL;
	return (unsigned int)((state >> 33) % n);
}

static void
fail (const char * const what)
{
	fprintf(stderr, "oracle: %s\n", what);
	exit(1);
}

static unsigned int
count_pieces (const struct hnef_board * const board, unsigned short blen)
{
	unsigned int	i, n = 0;
	for (i = 0; i < blen; ++i)
	{
		n += (0 != board->pieces[i]);
	}
	return n;
}

int
main (int argc, char ** argv)
{
	struct hnef_game	* game;
	struct hnef_listm	* list;
	struct hnef_listmh	* hist;
	struct hnef_board	* scratch;
	struct hnef_aiminimax	* aim[2] = { NULL, NULL };
	enum HNEF_RVALID	valid;
	enum HNEF_RREAD		read_error;
	enum HNEF_FR		fr = HNEF_FR_SUCCESS;
	FILE			* file;
	unsigned long		ply, plies, depth, every, opening;
	unsigned short		blen, p;
	struct hnef_move	last[2] = { { 0, 0 }, { 0, 0 } };
	int			has_last[2] = { 0, 0 };

	if (7 != argc)
	{
		fail("usage: oracle RULEFILE SEED PLIES DEPTH AI_EVERY OPENING");
	}
	state	= strtoull(argv[2], NULL, 10) * 2654435761ULL + 1;
	plies	= strtoul(argv[3], NULL, 10);
	depth	= strtoul(argv[4], NULL, 10);
	every	= strtoul(argv[5], NULL, 10);
	opening	= strtoul(argv[6], NULL, 10);

	game	= hnef_alloc_game();
	file	= fopen(argv[1], "r");
	if (NULL == game || NULL == file)
	{
		fail("cannot open");
	}
	if (HNEF_FR_SUCCESS != hnef_game_init_file(game, file, & read_error, & valid)
	|| HNEF_RVALID_SUCCESS != valid)
	{
		fail("invalid rules");
	}
	fclose(file);
	blen	= (unsigned short)(game->rules->bwidth * game->rules->bheight);
	list	= hnef_alloc_listm(64);
	hist	= hnef_alloc_listmh(64);
	scratch	= hnef_alloc_board(blen);
	if (NULL == list || NULL == hist || NULL == scratch)
	{
		fail("memory");
	}
	if (depth > 0)
	{
		for (p = 0; p < 2; ++p)
		{
			aim[p] = hnef_alloc_aiminimax(game, p, (unsigned short)depth, & fr);
			if (NULL == aim[p])
			{
				fail("computer");
			}
		}
	}

	printf("G %u %u\n", (unsigned int)game->rules->bwidth, (unsigned int)game->rules->bheight);
	for (ply = 0; ply <= plies; ++ply)
	{
		unsigned short	winner = 9999, turn;
		HNEF_BOOL	over, legal = HNEF_FALSE;
		size_t		i, chosen = 0;
		unsigned short	pos = 0, dest = 0;
		int		picked = 0;

		over	= hnef_game_over(game, & winner);
		turn	= game->board->turn;
		printf("S %u %d %d ", (unsigned int)turn, over ? 1 : 0, over ? (int)winner : -1);
		for (p = 0; p < blen; ++p)
		{
			putchar('0' + game->board->pieces[p]);
		}
		putchar('\n');
		if (over)
		{
			break;
		}

		hnef_listm_clear(list);
		if (HNEF_FR_SUCCESS != hnef_board_moves_get(game, game->board, game->movehist, list))
		{
			fail("moves");
		}
		printf("L");
		for (i = 0; i < list->elemc; ++i)
		{
			printf(" %u %u", (unsigned int)list->elems[i].pos, (unsigned int)list->elems[i].dest);
		}
		putchar('\n');
		if (ply == plies || 0 == list->elemc)
		{
			break;
		}

		if (depth > 0 && ply >= opening)
		{
			if (HNEF_FR_SUCCESS != aiminimax_command(game, aim[turn], & pos, & dest,
					NULL, NULL, NULL))
			{
				fail("search");
			}
			printf("A %lu %u %u\n", depth, (unsigned int)pos, (unsigned int)dest);
			picked = 1;
		}
		else if (every > 0 && depth > 0 && 0 == ply % every)
		{
			if (HNEF_FR_SUCCESS != aiminimax_command(game, aim[turn], & pos, & dest,
					NULL, NULL, NULL))
			{
				fail("search");
			}
			printf("A %lu %u %u\n", depth, (unsigned int)pos, (unsigned int)dest);
		}

		if (!picked)
		{
			const unsigned int how = rnd(100);
			if (how < 22 && has_last[turn])
			{	/* Go back where the last move of this side came from. */
				for (i = 0; i < list->elemc; ++i)
				{
					if (list->elems[i].pos == last[turn].dest
					&& list->elems[i].dest == last[turn].pos)
					{
						chosen = i;
						picked = 1;
					}
				}
			}
			else if (how < 62)
			{	/* A capture, when there is one. */
				const unsigned int before = count_pieces(game->board, blen);
				const size_t start = rnd((unsigned int)list->elemc);
				for (i = 0; i < list->elemc && !picked; ++i)
				{
					const size_t j = (start + i) % list->elemc;
					hnef_board_copy(game->board, scratch, blen);
					if (HNEF_FR_SUCCESS != hnef_listmh_copy(game->movehist, hist)
					|| HNEF_FR_SUCCESS != hnef_board_move_unsafe(game, scratch, hist,
							list->elems[j].pos, list->elems[j].dest))
					{
						fail("try");
					}
					if (count_pieces(scratch, blen) < before)
					{
						chosen = j;
						picked = 1;
					}
				}
			}
			else if (how < 78)
			{	/* The king, when this side has it. */
				const size_t start = rnd((unsigned int)list->elemc);
				for (i = 0; i < list->elemc && !picked; ++i)
				{
					const size_t j = (start + i) % list->elemc;
					if (game->board->pieces[list->elems[j].pos] & 4)
					{
						chosen = j;
						picked = 1;
					}
				}
			}
			if (!picked)
			{
				chosen = rnd((unsigned int)list->elemc);
			}
			pos	= list->elems[chosen].pos;
			dest	= list->elems[chosen].dest;
		}

		printf("M %u %u\n", (unsigned int)pos, (unsigned int)dest);
		if (HNEF_FR_SUCCESS != hnef_game_move(game, pos, dest, & legal) || !legal)
		{
			fail("illegal move");
		}
		last[turn].pos	= pos;
		last[turn].dest	= dest;
		has_last[turn]	= 1;
	}
	return 0;
}
