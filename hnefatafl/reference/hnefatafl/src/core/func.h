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
#ifndef HNEF_CORE_FUNC_H
#define HNEF_CORE_FUNC_H

#include "boolt.h"	/* HNEF_BOOL */
#include "funct.h"	/* HNEF_FR, HNEF_RREAD, HNEF_RVALID */

extern
HNEF_BOOL
hnef_rread_good (
	const enum HNEF_RREAD
	)
/*@modifies nothing@*/
;

extern
HNEF_BOOL
hnef_rvalid_good (
	const enum HNEF_RVALID
	)
/*@modifies nothing@*/
;

extern
HNEF_BOOL
hnef_fr_good (
	const enum HNEF_FR
	)
/*@modifies nothing@*/
;

/*@unused@*/
extern
HNEF_BOOL
hnef_fr_fail_io (
	const enum HNEF_FR
	)
/*@modifies nothing@*/
;

#endif

