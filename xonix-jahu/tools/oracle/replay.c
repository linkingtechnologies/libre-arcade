/* SPDX-FileCopyrightText: 2026 Libre Arcade contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Draws the lines of a trace (see stub.c) with a real X server, on an 8 bit
 * display like the one the game was written for, and writes the picture as
 * raw RGB at every SNAP line. Needs the server font 10x20.
 *   gcc replay.c -o replay -lX11 && ./replay prefix < trace
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <X11/Xlib.h>
#include <X11/Xutil.h>

static Display *d;
static Pixmap p;
static GC gc;

static unsigned long
pixel (unsigned long rgb)
{
  static unsigned long seen[256], pix[256];
  static int n;
  XColor c;
  int i;
  for (i = 0; i < n; i++)
    if (seen[i] == rgb)
      return pix[i];
  c.red = (rgb >> 16) * 257, c.green = ((rgb >> 8) & 255) * 257, c.blue = (rgb & 255) * 257;
  if (!XAllocColor (d, DefaultColormap (d, DefaultScreen (d)), &c))
    exit (4);
  seen[n] = rgb;
  return pix[n++] = c.pixel;
}

int
main (int argc, char **argv)
{
  static char line[4096];
  XImage *ball;
  char name[512];
  unsigned long rgb;
  int a, b, c, e, f, g, n, i;
  d = XOpenDisplay (0);
  if (!d || DefaultDepth (d, DefaultScreen (d)) != 8)
    return 2;
  p = XCreatePixmap (d, DefaultRootWindow (d), 800, 520, 8);
  gc = XCreateGC (d, p, 0, 0);
  XSetFont (d, gc, XLoadFont (d, "10x20"));
  XSetForeground (d, gc, pixel (0x87ceeb));
  XFillRectangle (d, p, gc, 0, 0, 800, 520);
  ball = XCreateImage (d, DefaultVisual (d, DefaultScreen (d)), 8, ZPixmap, 0, calloc (100, 1), 10, 10, 8, 10);
  while (fgets (line, sizeof line, stdin))
    {
      line[strcspn (line, "\n")] = 0;
      if (sscanf (line, "FR %lx %d %d %d %d", &rgb, &a, &b, &c, &e) == 5)
	XSetForeground (d, gc, pixel (rgb)), XFillRectangle (d, p, gc, a, b, c, e);
      else if (sscanf (line, "FP %lx %d %n", &rgb, &n, &f) == 2)
	{
	  XPoint pt[4];
	  char *s = line + f;
	  for (i = 0; i < n; i++)
	    pt[i].x = strtol (s, &s, 10), pt[i].y = strtol (s, &s, 10);
	  XSetForeground (d, gc, pixel (rgb)), XFillPolygon (d, p, gc, pt, n, Convex, CoordModeOrigin);
	}
      else if (sscanf (line, "FA %lx %d %d %d %d", &rgb, &a, &b, &c, &e) == 5)
	XSetForeground (d, gc, pixel (rgb)), XFillArc (d, p, gc, a, b, c, e, 0, 360 * 64);
      else if (sscanf (line, "DA %lx %d %d %d %d", &rgb, &a, &b, &c, &e) == 5)
	XSetForeground (d, gc, pixel (rgb)), XDrawArc (d, p, gc, a, b, c, e, 0, 360 * 64);
      else if (sscanf (line, "L %lx %d %d %d %d", &rgb, &a, &b, &c, &e) == 5)
	XSetForeground (d, gc, pixel (rgb)), XDrawLine (d, p, gc, a, b, c, e);
      else if (sscanf (line, "S %lx %d %d %n", &rgb, &a, &b, &f) == 3)
	XSetForeground (d, gc, pixel (rgb)), XDrawString (d, p, gc, a, b, line + f, strlen (line + f));
      else if (!strncmp (line, "BALL ", 5))
	{
	  char *s = line + 5;
	  for (i = 0; i < 100; i++)
	    XPutPixel (ball, i % 10, i / 10, pixel (strtoul (s, &s, 16)));
	}
      else if (sscanf (line, "PB %d %d", &a, &b) == 2)
	XPutImage (d, p, gc, ball, 0, 0, a, b, 10, 10);
      else if (sscanf (line, "SNAP %d", &g) == 1)
	{
	  XImage *im = XGetImage (d, p, 0, 0, 800, 520, AllPlanes, ZPixmap);
	  XColor col[256];
	  FILE *out;
	  for (i = 0; i < 256; i++)
	    col[i].pixel = i;
	  XQueryColors (d, DefaultColormap (d, DefaultScreen (d)), col, 256);
	  snprintf (name, sizeof name, "%s%d.rgb", argv[1], g);
	  out = fopen (name, "wb");
	  for (b = 0; b < 520; b++)
	    for (a = 0; a < 800; a++)
	      {
		XColor *k = &col[XGetPixel (im, a, b)];
		putc (k->red >> 8, out), putc (k->green >> 8, out), putc (k->blue >> 8, out);
	      }
	  fclose (out);
	  XDestroyImage (im);
	}
    }
  return 0;
}
