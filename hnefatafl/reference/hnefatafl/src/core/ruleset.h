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
#ifndef HNEF_CORE_RULESET_H
#define HNEF_CORE_RULESET_H

#include "boolt.h"	/* HNEF_BOOL */
#include "config.h"	/* HNEF_RSTR */
#include "funct.h"	/* HNEF_FR */
#include "rulesett.h"	/* hnef_ruleset */

extern
HNEF_BOOL
hnef_ruleset_valid_size (
	const unsigned short
	)
/*@modifies nothing@*/
;

/*@-protoparamname@*/
extern
enum HNEF_FR
hnef_ruleset_init_done (
/*@partial@*/
/*@notnull@*/
	struct hnef_ruleset	* const HNEF_RSTR rules,
	const unsigned short	bwidth,
	const unsigned short	bheight
	)
/*@modifies * rules@*/
;
/*@=protoparamname@*/

/*@-protoparamname@*/
extern
void
hnef_ruleset_clear (
/*@in@*/
/*@notnull@*/
	struct hnef_ruleset	* const HNEF_RSTR rules
	)
/*@modifies * rules@*/
;
/*@=protoparamname@*/

/*@null@*/
/*@only@*/
/*@partial@*/
extern
struct hnef_ruleset *
hnef_alloc_ruleset (void)
/*@modifies nothing@*/
;

/*@-protoparamname@*/
extern
void
hnef_free_ruleset (
/*@notnull@*/
/*@owned@*/
/*@special@*/
	struct hnef_ruleset	* const rules
	)
/*@modifies rules->pieces, rules->squares, rules@*/
/*@releases rules->pieces, rules->squares, rules@*/
;
/*@=protoparamname@*/

#endif

