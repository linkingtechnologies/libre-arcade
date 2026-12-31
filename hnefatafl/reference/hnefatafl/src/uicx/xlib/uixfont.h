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
#ifdef	HNEFATAFL_UI_XLIB

#ifndef HNEF_UI_UIXFONT_H
#define HNEF_UI_UIXFONT_H

#include "gleipnir_lang.h"	/* gleip_lang */

#include "funcxt.h"	/* HNEF_FRX */
#include "uixfontt.h"
#include "uixt.h"	/* hnef_uix */

extern
int
hnef_uix_font_textwidth (
/*@in@*/
/*@notnull@*/
	struct hnef_uix	* const HNEF_RSTR,
/*@in@*/
/*@notnull@*/
	const char	* const HNEF_RSTR
	)
/*@modifies nothing@*/
;

/*@-protoparamname@*/
extern
enum HNEF_FR
hnef_uix_font_print (
/*@in@*/
/*@notnull@*/
	struct hnef_uix	* const HNEF_RSTR uix,
/*@in@*/
/*@notnull@*/
	const char	* const HNEF_RSTR str,
	const int	x,
	const int	y,
/*@notnull@*/
/*@out@*/
	enum HNEF_FRX	* const HNEF_RSTR frx
	)
/*@modifies * uix, * frx@*/
;
/*@=protoparamname@*/

/*@-protoparamname@*/
/*@in@*/
/*@null@*/
/*@only@*/
extern
struct hnef_uix_font *
hnef_alloc_uix_font_init (
/*@in@*/
/*@notnull@*/
	const struct gleip_lang	* const GLEIP_RSTR lang,
/*@in@*/
/*@notnull@*/
	Display			* const dpy,
	GC			const gc,
/*@in@*/
/*@null@*/
	const char		* const HNEF_RSTR setlocale_return,
/*@out@*/
/*@notnull@*/
	enum HNEF_FRX		* const HNEF_RSTR frx
	)
/*@globals fileSystem, stderr@*/
/*@modifies fileSystem, stderr, * frx@*/
;
/*@=protoparamname@*/

/*@-protoparamname@*/
extern
void
hnef_free_uix_font_fini (
/*@in@*/
/*@notnull@*/
	struct hnef_uix		* const HNEF_RSTR uix,
/*@in@*/
/*@notnull@*/
/*@owned@*/
/*@special@*/
	struct hnef_uix_font	* const HNEF_RSTR font
	)
/*@modifies font@*/
/*@releases font@*/
;
/*@=protoparamname@*/

#endif

#endif	/* HNEFATAFL_UI_XLIB */

