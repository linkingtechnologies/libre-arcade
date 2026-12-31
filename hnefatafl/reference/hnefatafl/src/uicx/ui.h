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
#ifndef HNEF_UI_UI_H
#define HNEF_UI_UI_H

#include "uit.h"	/* hnef_ui */

#ifdef	HNEFATAFL_UI_AIM
/*@-protoparamname@*/
extern
void
hnef_uic_reset (
/*@notnull@*/
/*@out@*/
	struct hnef_uic	* const HNEF_RSTR uic
	)
/*@modifies * uic@*/
;
/*@=protoparamname@*/
#endif	/* HNEFATAFL_UI_AIM */

/*@-protoparamname@*/
extern
void
hnef_free_ui (
/*@notnull@*/
/*@owned@*/
/*@special@*/
	struct hnef_ui	* const HNEF_RSTR ui
	)
/*@modifies ui@*/
/*@releases ui@*/
;
/*@=protoparamname@*/

/*@-protoparamname@*/
/*@in@*/
/*@null@*/
/*@only@*/
extern
struct hnef_ui *
hnef_alloc_ui (
/*@notnull@*/
/*@out@*/
	enum HNEF_FR	* const HNEF_RSTR fr
	)
/*@globals errno@*/
/*@modifies errno, * fr@*/
;
/*@=protoparamname@*/

#endif

