/* SPDX-FileCopyrightText: 2026 Libre Arcade contributors
   SPDX-License-Identifier: GPL-3.0-or-later */
/*
 * Has xblackjack's own Draw.c draw every card on an X server and writes the
 * picture as a PPM. The sheet is 14 columns by 4 rows of 81x125 cells on the
 * table's green: column r, row s is rank r of suit s (Card.h numbering).
 * Column 13 holds the back, then the two outlines alone (face, and back with
 * blue for the pattern), from which tools/make-shapes.mjs takes the corners.
 *
 * usage (with DISPLAY set, e.g. under Xvfb): cards OUT.ppm
 */
#include <stdio.h>
#include <stdlib.h>
#include <X11/Intrinsic.h>
#include <X11/Xlib.h>
#include <X11/Xutil.h>
#include <X11/Xmu/Drawing.h>

extern void draw_init();
extern void draw_card();
extern void draw_cardback();

static Display *dpy;
static Drawable sheet;

/* Draw.c asks the toolkit for its areas' windows and sets their colours. */
#undef XtWindowOfObject
Window XtWindowOfObject(Widget w) { return (Window)sheet; }
void XtSetValues(Widget w, ArgList a, Cardinal n) {}
void XtGetValues(Widget w, ArgList a, Cardinal n) {}

#define CW 81
#define CH 125
#define COLS 14
#define ROWS 4

int main(int argc, char **argv)
{
	/* Draw.c's own suit order: Spade, Heart, Diamond, Club. */
	static const int suit_of[] = { 3 /* clubs */, 2, 1, 0 };
	static struct { Window window; } widget[64];
	XColor green, exact;
	XImage *img;
	GC gc;
	int screen, r, s, x, y;
	FILE *f;

	if (argc != 2 || !(dpy = XOpenDisplay(NULL))) {
		fprintf(stderr, "usage: cards OUT.ppm (needs DISPLAY)\n");
		return 1;
	}
	screen = DefaultScreen(dpy);
	sheet = XCreatePixmap(dpy, RootWindow(dpy, screen), CW * COLS, CH * ROWS,
			      DefaultDepth(dpy, screen));
	gc = XCreateGC(dpy, sheet, 0, NULL);
	XAllocNamedColor(dpy, DefaultColormap(dpy, screen), "Forest Green", &green, &exact);
	XSetForeground(dpy, gc, green.pixel);
	XFillRectangle(dpy, sheet, gc, 0, 0, CW * COLS, CH * ROWS);

	draw_init(dpy, screen, (Widget)widget, (Widget)widget, (Widget)widget);
	for (s = 0; s < ROWS; s++)
		for (r = 0; r < 13; r++)
			draw_card(sheet, r * CW + 1, s * CH + 1, r, suit_of[s]);
	draw_cardback(sheet, 13 * CW + 1, 1);

	/* The same calls as draw_card() and draw_cardback(), in plain colours. */
	x = 13 * CW + 1;
	y = CH + 1;
	XSetForeground(dpy, gc, WhitePixel(dpy, screen));
	XmuFillRoundedRectangle(dpy, sheet, gc, x, y, 79, 123, 7, 7);
	XSetForeground(dpy, gc, BlackPixel(dpy, screen));
	XmuDrawRoundedRectangle(dpy, sheet, gc, x, y, 79, 123, 7, 7);
	y = 2 * CH + 1;
	XmuFillRoundedRectangle(dpy, sheet, gc, x, y, 79, 123, 7, 7);
	XSetForeground(dpy, gc, 0x0000ff);
	XmuFillRoundedRectangle(dpy, sheet, gc, x + 2, y + 2, 75, 119, 7, 7);

	img = XGetImage(dpy, sheet, 0, 0, CW * COLS, CH * ROWS, AllPlanes, ZPixmap);
	f = fopen(argv[1], "wb");
	fprintf(f, "P6\n%d %d\n255\n", CW * COLS, CH * ROWS);
	for (y = 0; y < CH * ROWS; y++)
		for (x = 0; x < CW * COLS; x++) {
			unsigned long p = XGetPixel(img, x, y);
			putc(p >> 16 & 255, f);
			putc(p >> 8 & 255, f);
			putc(p & 255, f);
		}
	fclose(f);
	return 0;
}
