/* SPDX-FileCopyrightText: 2026 Libre Arcade contributors
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * Stands in for Xlib, the timer and the clock, so that the unchanged xonix.c
 * runs without a server, deterministically. It reads a script on stdin and
 * prints every drawing call, and the game state after every step.
 *
 * Script lines: T (timer tick), D key / U key (key press and release:
 * u r d l o), X x y w h (expose), LIMIT n (set the level limit).
 * Environment: XONIX_SEED (value of time()), XONIX_USEGIF=1 with
 * XONIX_GIFDIR (a folder holding a.gif).
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <signal.h>
#include <time.h>
#include <dirent.h>
#include <sys/time.h>
#include <X11/Xlib.h>
#include <X11/Xutil.h>
#include <X11/Xresource.h>
#include <X11/keysym.h>

/* the game's globals */
extern unsigned char pole[80][50], pole2;
extern int x, y, xs, ys, smer, smer1, live, score, level, zabrano, limit, pocprisery, pocvybarv, stav;
extern int ps[100][2], pp[100][2];
extern XImage *koule1, *obrazek;

static unsigned long fg;
static void (*handler) (int);
static int armed;
static long steps;

static unsigned
fnv (unsigned h, const void *p, size_t n)
{
  const unsigned char *c = p;
  while (n--)
    h = (h ^ *c++) * 16777619u;
  return h;
}

static void
state (void)
{
  unsigned b = 2166136261u;
  int i;
  for (i = 0; i < pocprisery && i < 100; i++)
    {
      b = fnv (b, ps[i], sizeof ps[i]);
      b = fnv (b, pp[i], sizeof pp[i]);
    }
  printf ("ST %ld pole=%08x balls=%08x at=%d,%d safe=%d,%d dir=%d,%d lives=%d score=%d level=%d claimed=%d limit=%d n=%d fills=%d stav=%d under=%d\n",
	  steps, fnv (2166136261u, pole, sizeof pole), b, x, y, xs, ys, smer, smer1, live, score, level, zabrano, limit,
	  pocprisery, pocvybarv, stav, pole2);
}

/* ---- the event loop ---- */

int
XNextEvent (Display * d, XEvent * e)
{
  static int first = 1;
  char line[128], key;
  if (!first)
    {
      steps++;
      state ();
    }
  first = 0;
  while (fgets (line, sizeof line, stdin))
    {
      int a, b, w, h;
      memset (e, 0, sizeof *e);
      if (line[0] == 'T')
	{
	  if (armed)
	    {
	      armed = 0;
	      handler (SIGALRM);
	      steps++;
	      state ();
	    }
	}
      else if (sscanf (line, "LIMIT %d", &a) == 1)
	limit = a;
      else if (sscanf (line, "D %c", &key) == 1 || sscanf (line, "U %c", &key) == 1)
	{
	  const char *k = "urdlo";
	  e->type = line[0] == 'D' ? KeyPress : KeyRelease;
	  e->xkey.keycode = 1 + (strchr (k, key) - k);
	  return 0;
	}
      else if (sscanf (line, "X %d %d %d %d", &a, &b, &w, &h) == 4)
	{
	  e->type = Expose;
	  e->xexpose.x = a, e->xexpose.y = b, e->xexpose.width = w, e->xexpose.height = h;
	  return 0;
	}
    }
  printf ("END\n");
  exit (0);
}

KeySym
XLookupKeysym (XKeyEvent * e, int index)
{
  static const KeySym sym[] = { XK_Up, XK_Right, XK_Down, XK_Left, XK_space };
  return sym[e->keycode - 1];
}

int XEventsQueued (Display * d, int mode) { return 0; }

__sighandler_t
signal (int sig, __sighandler_t h)
{
  handler = h;
  return 0;
}

int
setitimer (__itimer_which_t which, const struct itimerval *v, struct itimerval *old)
{
  armed = 1;
  printf ("TIMER %ld %ld\n", (long) v->it_value.tv_sec, (long) v->it_value.tv_usec);
  return 0;
}

time_t time (time_t * t) { return atol (getenv ("XONIX_SEED") ? getenv ("XONIX_SEED") : "1"); }

/* With XONIX_USEGIF the picture folder holds one file, a.gif: the game then
 * calls rand() exactly once for each picture it loads. */
static int entry;
int chdir (const char *p) { return 0; }
DIR *opendir (const char *p) { return (DIR *) & entry; }
void rewinddir (DIR * d) { entry = 0; }
struct dirent *
readdir (DIR * d)
{
  static struct dirent e;
  if (entry++)
    return 0;
  strcpy (e.d_name, "a.gif");
  return &e;
}

/* ---- drawing ---- */

int XSetForeground (Display * d, GC gc, unsigned long c) { fg = c; return 0; }
int XFillRectangle (Display * d, Drawable w, GC gc, int a, int b, unsigned int c, unsigned int e)
{ printf ("FR %06lx %d %d %u %u\n", fg, a, b, c, e); return 0; }
int
XFillPolygon (Display * d, Drawable w, GC gc, XPoint * p, int n, int shape, int mode)
{
  int i;
  printf ("FP %06lx %d", fg, n);
  for (i = 0; i < n; i++)
    printf (" %d %d", p[i].x, p[i].y);
  printf ("\n");
  return 0;
}
int XFillArc (Display * d, Drawable w, GC gc, int a, int b, unsigned int c, unsigned int e, int f, int g)
{ printf ("FA %06lx %d %d %u %u\n", fg, a, b, c, e); return 0; }
int XDrawArc (Display * d, Drawable w, GC gc, int a, int b, unsigned int c, unsigned int e, int f, int g)
{ printf ("DA %06lx %d %d %u %u\n", fg, a, b, c, e); return 0; }
int XDrawLine (Display * d, Drawable w, GC gc, int a, int b, int c, int e)
{ printf ("L %06lx %d %d %d %d\n", fg, a, b, c, e); return 0; }
int XDrawString (Display * d, Drawable w, GC gc, int a, int b, const char *s, int n)
{ printf ("S %06lx %d %d %.*s\n", fg, a, b, n, s); return 0; }
int XTextWidth (XFontStruct * f, const char *s, int n) { return 10 * n; }

int
XPutImage (Display * d, Drawable w, GC gc, XImage * im, int sx, int sy, int dx, int dy, unsigned int cw, unsigned int ch)
{
  static int shown;
  unsigned h = 2166136261u;
  unsigned int i, j;
  if (im == koule1)
    {
      if (!shown)
	{
	  shown = 1;
	  printf ("BALL");
	  for (i = 0; i < 100; i++)
	    printf (" %06x", ((unsigned int *) im->data)[i]);
	  printf ("\n");
	}
      printf ("PB %d %d\n", dx, dy);
      return 0;
    }
  /* the background picture: one byte a pixel */
  for (j = sy; j < sy + ch; j++)
    for (i = sx; i < sx + cw; i++)
      if (i < (unsigned) im->width && j < (unsigned) im->height)
	h = fnv (h, im->data + j * im->width + i, 1);
  printf ("PI %d %d %d %d %u %u %08x\n", sx, sy, dx, dy, cw, ch, h);
  return 0;
}

/* ---- images ---- */

static int put_pixel (XImage * im, int a, int b, unsigned long p)
{ ((unsigned int *) im->data)[b * im->width + a] = p; return 0; }

/* The only 10 x 10 image, the ball, is written through XPutPixel: it gets 32
 * bits a pixel here, to hold the colours. */
static int
destroy_image (XImage * im)
{
  free (im->data);
  free (im);
  return 0;
}

XImage *
XCreateImage (Display * d, Visual * v, unsigned int depth, int format, int offset, char *data,
	      unsigned int w, unsigned int h, int pad, int bpl)
{
  XImage *im = calloc (1, sizeof *im);
  im->width = w;
  im->height = h;
  im->data = data;
  if (w == 10 && h == 10)
    {
      im->data = calloc (w * h, 4);
    }
  im->f.put_pixel = put_pixel;
  im->f.destroy_image = destroy_image;
  return im;
}

/* ---- colours ---- */

static const struct { const char *name; int r, g, b; } named[] = {
  {"Sky Blue", 135, 206, 235}, {"gray75", 191, 191, 191}, {"black", 0, 0, 0}, {"white", 255, 255, 255},
  {"gray25", 64, 64, 64}, {"blue", 0, 0, 255}, {"red", 255, 0, 0}
};

Status
XParseColor (Display * d, Colormap m, const char *s, XColor * c)
{
  int i;
  for (i = 0; i < 7; i++)
    if (!strcmp (s, named[i].name))
      {
	c->red = named[i].r * 257, c->green = named[i].g * 257, c->blue = named[i].b * 257;
	return 1;
      }
  fprintf (stderr, "unknown colour %s\n", s);
  exit (3);
}

/* A pixel number is the colour itself. The GIF loader keeps only its low byte
 * (the blue component), which is what PI lines hash. */
Status
XAllocColor (Display * d, Colormap m, XColor * c)
{
  c->pixel = ((c->red >> 8) << 16) | ((c->green >> 8) << 8) | (c->blue >> 8);
  return 1;
}

int XQueryColors (Display * d, Colormap m, XColor * c, int n) { return 0; }
int XFreeColors (Display * d, Colormap m, unsigned long *p, int n, unsigned long planes) { return 0; }

/* ---- resources ---- */

void XrmInitialize (void) { }
XrmDatabase XrmGetFileDatabase (const char *f) { static int x; return (XrmDatabase) & x; }
void XrmParseCommand (XrmDatabase * db, XrmOptionDescList t, int n, const char *name, int *argc, char **argv) { }

Bool
XrmGetResource (XrmDatabase db, const char *name, const char *class, char **type, XrmValue * v)
{
  const char *res = strrchr (name, '.') + 1, *s = 0;
  if (!strcmp (res, "background")) s = "Sky Blue";
  if (!strcmp (res, "foreground")) s = "gray75";
  if (!strcmp (res, "man")) s = "black";
  if (!strcmp (res, "topleftshade")) s = "white";
  if (!strcmp (res, "bottomrightshade")) s = "gray25";
  if (!strcmp (res, "text")) s = "blue";
  if (!strcmp (res, "usegif")) s = getenv ("XONIX_USEGIF") ? "on" : "no";
  if (!strcmp (res, "gifdir")) s = getenv ("XONIX_GIFDIR");
  if (!strcmp (res, "font")) s = "10x20";
  if (!strcmp (res, "ball")) s = "red";
  if (!s) return False;
  v->addr = (char *) s;
  v->size = strlen (s) + 1;
  return True;
}

/* ---- the display and the window ---- */

static Visual visual;
static Screen screens[1];
static struct { char pad[sizeof (*(_XPrivDisplay) 0)]; } fake;

Display *
XOpenDisplay (const char *n)
{
  _XPrivDisplay d = (_XPrivDisplay) & fake;
  visual.map_entries = 256;
  screens[0].root_visual = &visual;
  screens[0].root_depth = 8;
  screens[0].root = 1;
  screens[0].cmap = 1;
  screens[0].white_pixel = 0xffffff;
  d->screens = screens;
  d->nscreens = 1;
  return (Display *) d;
}

Colormap XDefaultColormap (Display * d, int s) { return 1; }
Font XLoadFont (Display * d, const char *n) { return 1; }
XFontStruct *
XQueryFont (Display * d, XID f)
{
  static XFontStruct s;
  s.max_bounds.ascent = 16;
  s.max_bounds.descent = 4;
  return &s;
}
Window XCreateSimpleWindow (Display * d, Window p, int a, int b, unsigned int c, unsigned int e, unsigned int f,
			    unsigned long g, unsigned long h) { return 2; }
XWMHints *XGetWMHints (Display * d, Window w) { return 0; }
int XSetStandardProperties (Display * d, Window w, const char *a, const char *b, Pixmap p, char **argv, int argc, XSizeHints * h) { return 0; }
Pixmap XCreateBitmapFromData (Display * d, Drawable w, const char *p, unsigned int a, unsigned int b) { return 3; }
int XSetNormalHints (Display * d, Window w, XSizeHints * h) { return 0; }
int XMapWindow (Display * d, Window w) { return 0; }
int XFlush (Display * d) { return 0; }
GC XCreateGC (Display * d, Drawable w, unsigned long m, XGCValues * v) { return 0; }
int XSetFont (Display * d, GC gc, Font f) { return 0; }
int XSelectInput (Display * d, Window w, long m) { return 0; }
Status XGetWindowAttributes (Display * d, Window w, XWindowAttributes * a)
{ memset (a, 0, sizeof *a); a->width = 800; a->height = 520; return 1; }
