/*
 * Copyright © 2013-2014 Alexander Söderlund, Sweden
 *
 * Permission to use, copy, modify, and distribute this software for any
 * purpose with or without fee is hereby granted, provided that the
 * above copyright notice and this permission notice appear in all
 * copies.
 *
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL
 * WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE
 * AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL
 * DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR
 * PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
 * TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
 * PERFORMANCE OF THIS SOFTWARE.
 */
#include <assert.h>	/* assert */
#include <stdlib.h>	/* malloc, free */

#include "player.h"

/*
 * Checks if a player index is valid.
 */
HNEF_BOOL
hnef_player_index_valid (
	const unsigned short	index
	)
/*@modifies nothing@*/
{
	return	index < HNEF_PLAYERS_MAX
		? HNEF_TRUE
		: HNEF_FALSE;
}

/*
 * Initializes optimization variables in p.
 */
void
hnef_player_initopt (
	const struct hnef_game	* const HNEF_RSTR game,
	struct hnef_player	* const HNEF_RSTR player
	)
{
	unsigned short	i;
	for (i = (unsigned short)0; i < game->rules->type_piecec; ++i)
	{
		const struct hnef_type_piece * const HNEF_RSTR tp =
			& game->rules->type_pieces[i];
		if	(tp->owner == player->index)
		{
			player->opt_owned = (HNEF_BIT_U8)
				((unsigned int)player->opt_owned
				| (unsigned int)tp->bit);
			if	(tp->escape)
			{
				player->opt_owned_esc = (HNEF_BIT_U8)
				((unsigned int)player->opt_owned_esc
					| (unsigned int)tp->bit);
			}
		}
	}
}

void
hnef_player_clear (
	struct hnef_player	* const HNEF_RSTR player
	)
{
	assert	(NULL != player);

	player->opt_owned	= HNEF_BIT_U8_EMPTY;
	player->opt_owned_esc	= HNEF_BIT_U8_EMPTY;
}

/*
 * Returns HNEF_TRUE if values were initialized, or HNEF_FALSE if they
 * were invalid.
 */
HNEF_BOOL
hnef_player_init (
	struct hnef_player	* const HNEF_RSTR player,
	const unsigned short	index
	)
{
	assert	(NULL != player);

	if	(!hnef_player_index_valid(index))
	{
		return HNEF_FALSE;
	}
	player->index		= index;
	return	HNEF_TRUE;
}

/*
 * `hnef_player_clear()` is NOT called automatically by this function.
 */
struct hnef_player *
hnef_alloc_player (void)
{
	struct hnef_player	* const HNEF_RSTR player
				= malloc(sizeof(* player));
	return	player;
}

void
hnef_free_player (
	struct hnef_player	* const HNEF_RSTR player
	)
{
	free(player);
}

