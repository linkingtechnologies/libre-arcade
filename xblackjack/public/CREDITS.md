# Credits

**xblackjack 2.2** (files dated 18 June 1993), an X11/Motif program by Kirk
Erickson. The play tables are Edward O. Thorp's "complete point-count system"
(*Beat the Dealer*). The card pictures come from the Solitaire "Spider" by way
of Donald R. Woods (Sun), David Lemke (NCD) and Heather Rose (Sun).

The [Libre Arcade project](https://github.com/linkingtechnologies/libre-arcade) ported the program to the browser: the JavaScript in this
folder is its translation, GPL-3.0-or-later (see `LICENSE`). The original code
and pictures keep their own notices, below.

## The original notice

> Copyright 1992, Kirk Erickson and Silicon Graphics Inc.
>
> Permission to use, copy, modify, distribute, and sell this software and its
> documentation for any purpose is hereby granted without fee, provided that the
> above copyright notice appear in all copies and that both that copyright
> notice and this permission notice appear in supporting documentation, and that
> the name of Kirk Erickson and Silicon Graphics Inc. not be used in advertising
> or publicity pertaining to distribution of the software without specific,
> written prior permission. Kirk Erickson and Silicon Graphics Inc. make no
> representations about the suitability of this software for any purpose. It is
> provided "as is" without express or implied warranty.
>
> THE ABOVE-NAMED DISCLAIM ALL WARRANTIES WITH REGARD TO THIS SOFTWARE,
> INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS, IN NO EVENT
> SHALL THE ABOVE-NAMED BE LIABLE FOR ANY SPECIAL, INDIRECT OR CONSEQUENTIAL
> DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR
> PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS
> ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS
> SOFTWARE.

## The card pictures (`src/bitmaps.js`)

The notice of `Bitmaps.h` is at the top of that file: it adds

> Copyright 1989, Donald R. Woods and Sun Microsystems, Inc.
> Copyright 1990, David Lemke and Network Computing Devices Inc.

under the same terms. `Draw.c`, translated in `src/draw.js`, carries those three
and, under the same terms,

> Copyright 1990, Heather Rose and Sun Microsystems, Inc.

## The random numbers (`src/rand.js`)

Written by the Libre Arcade project from the description of glibc's `rand()`; no glibc code.
