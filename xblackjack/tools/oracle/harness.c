/* SPDX-FileCopyrightText: 2026 Libre Arcade contributors
   SPDX-License-Identifier: GPL-3.0-or-later */
/*
 * Runs xblackjack's own Main.c, Card.c and Strategy.c without a display.
 *
 * The toolkit calls they make are answered here by a small table of pretend
 * widgets that only remember what was set on them. XtMainLoop() is this file's
 * loop: it picks a legal action at random, calls the original callback the
 * button would call, and prints one JSON line describing everything a player
 * could see. The port replays the actions and must produce the same lines.
 *
 * usage: harness SEED ACTIONS [bankroll=N] [decks=N] [betunit=N] [adjust=1]
 *        [autoplay=1]
 */
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#include <X11/Intrinsic.h>
#include <X11/StringDefs.h>
#include <X11/Xlib.h>
#include <X11/Xutil.h>
#include <Xm/Xm.h>
#include <Xm/MessageB.h>

/* ------------------------------------------------------------- widgets --- */

typedef struct W {
	char name[64];
	struct W *parent;
	int managed, sensitive, value, maximum;
	long fg, bg;
	char *label, *message;
	struct W *def;
	struct { const char *name; XtCallbackProc proc; XtPointer data; } cb[8];
	int ncb;
	struct W *child[8]; /* message box buttons */
} W;

static W *all[4000];
static int nall;

static W *make(const char *name, Widget parent)
{
	W *w = calloc(1, sizeof *w);
	snprintf(w->name, sizeof w->name, "%s", name);
	w->parent = (W *)parent;
	w->sensitive = 1;
	w->fg = w->bg = -1;
	all[nall++] = w;
	return w;
}

static W *find(const char *name)
{
	int i;
	for (i = 0; i < nall; i++)
		if (!strcmp(all[i]->name, name))
			return all[i];
	fprintf(stderr, "no widget %s\n", name);
	exit(2);
}

static void set(W *w, const char *res, XtArgVal v)
{
	if (!strcmp(res, XmNlabelString)) {
		free(w->label);
		w->label = strdup((char *)v);
	} else if (!strcmp(res, XmNmessageString)) {
		free(w->message);
		w->message = strdup((char *)v);
	} else if (!strcmp(res, XmNsensitive))
		w->sensitive = v != 0;
	else if (!strcmp(res, XmNvalue))
		w->value = (int)v;
	else if (!strcmp(res, XmNmaximum))
		w->maximum = (int)v;
	else if (!strcmp(res, XmNdefaultButton))
		w->def = (W *)v;
	else if (!strcmp(res, XmNforeground))
		w->fg = (long)(int)v;
	else if (!strcmp(res, XmNbackground))
		w->bg = (long)(int)v;
}

static void setv(W *w, Arg *args, Cardinal n)
{
	Cardinal i;
	for (i = 0; i < n; i++)
		set(w, args[i].name, args[i].value);
}

/* ------------------------------------------------------------- toolkit --- */

#define KLASS(k) WidgetClass k
KLASS(tableWidgetClass);
KLASS(xmLabelWidgetClass);

void XtTblConfig() {}

Widget XtCreateManagedWidget(const char *n, WidgetClass c, Widget p, ArgList a, Cardinal na)
{
	W *w = make(n, p);
	setv(w, a, na);
	w->managed = 1;
	return (Widget)w;
}

#define CREATE(fn) \
	Widget fn(Widget p, char *n, ArgList a, Cardinal na) \
	{ W *w = make(n, p); setv(w, a, na); return (Widget)w; }
CREATE(XmCreatePanedWindow)
CREATE(XmCreateMainWindow)
CREATE(XmCreateDrawingArea)
CREATE(XmCreateLabel)
Widget XmCreateScale(Widget p, char *n, ArgList a, Cardinal na)
{
	W *w = make(n, p);
	w->value = 1; /* XBlackjack*YourBetScale.minimum */
	setv(w, a, na);
	return (Widget)w;
}
CREATE(XmCreatePushButton)
CREATE(XmCreateMenuBar)
CREATE(XmCreateCascadeButton)
CREATE(XmCreatePulldownMenu)
CREATE(XmCreateFormDialog)
CREATE(XmCreateQuestionDialog)
CREATE(XmCreateInformationDialog)

Widget XmCreateScrolledText(Widget p, char *n, ArgList a, Cardinal na)
{
	W *window = make("ScrolledWindow", p);
	return (Widget)make(n, (Widget)window);
}

void XtAddCallback(Widget wg, const char *n, XtCallbackProc p, XtPointer d)
{
	W *w = (W *)wg;
	w->cb[w->ncb].name = n;
	w->cb[w->ncb].proc = p;
	w->cb[w->ncb].data = d;
	w->ncb++;
}

static void call(W *w, const char *n, XtPointer data)
{
	int i;
	for (i = 0; i < w->ncb; i++)
		if (!strcmp(w->cb[i].name, n)) {
			w->cb[i].proc((Widget)w, w->cb[i].data, data);
			return; /* the drag and value callbacks are the same function */
		}
}

void XtCallCallbacks(Widget w, const char *n, XtPointer data) { call((W *)w, n, data); }
void XtCallActionProc(Widget w, const char *a, XEvent *e, String *p, Cardinal np)
{
	if (((W *)w)->sensitive)
		call((W *)w, XmNactivateCallback, NULL);
}
void XtManageChild(Widget w) { ((W *)w)->managed = 1; }
void XtUnmanageChild(Widget w) { ((W *)w)->managed = 0; }
Boolean XtIsManaged(Widget w) { return ((W *)w)->managed; }
void XtSetSensitive(Widget w, Boolean s) { ((W *)w)->sensitive = s != 0; }
Boolean XtIsSensitive(Widget w) { return ((W *)w)->sensitive; }
void XtSetValues(Widget w, ArgList a, Cardinal n) { setv((W *)w, a, n); }
void XtGetValues(Widget w, ArgList a, Cardinal n)
{
	Cardinal i;
	for (i = 0; i < n; i++) {
		if (!strcmp(a[i].name, XmNnumChildren))
			*(int *)a[i].value = 0;
		else if (!strcmp(a[i].name, XmNchildren))
			*(Widget **)a[i].value = NULL;
	}
}
void XtVaSetValues(Widget w, ...)
{
	va_list ap;
	char *n;
	va_start(ap, w);
	while ((n = va_arg(ap, char *)) != NULL)
		set((W *)w, n, va_arg(ap, XtArgVal));
	va_end(ap);
}
Widget XtNameToWidget(Widget parent, const char *n)
{
	int i;
	for (i = 0; i < nall; i++)
		if (all[i]->parent == (W *)parent && !strcmp(all[i]->name, n))
			return (Widget)all[i];
	return NULL;
}
Widget XtParent(Widget w) { return (Widget)((W *)w)->parent; }
Widget XmMessageBoxGetChild(Widget wg, unsigned char which)
{
	W *w = (W *)wg;
	if (!w->child[which & 7])
		w->child[which & 7] = make("messagebox-button", wg);
	return (Widget)w->child[which & 7];
}

static XtTimerCallbackProc pending;
XtIntervalId XtAppAddTimeOut(XtAppContext a, unsigned long ms, XtTimerCallbackProc p, XtPointer d)
{
	pending = p;
	return 1;
}
void XtRemoveTimeOut(XtIntervalId id) { pending = NULL; }

XmString XmStringCreate(char *s, XmStringCharSet c) { return (XmString)strdup(s); }
void XmStringFree(XmString s) { free(s); }

static W *focus;
Boolean XmProcessTraversal(Widget w, XmTraversalDirection d)
{
	if (d == XmTRAVERSE_CURRENT)
		focus = (W *)w;
	return True;
}
Boolean XtIsSubclass(Widget w, WidgetClass c) { return False; }
Boolean XmIsSash(Widget w) { return False; }

Boolean XtIsRealized(Widget w) { return True; }
void XtRealizeWidget(Widget w) {}
Window XtWindow(Widget w) { return (Window)w; }
/* XtWindow() and XtDisplay() are macros for these in some headers. */
#undef XtWindowOfObject
Window XtWindowOfObject(Widget w) { return (Window)w; }

static struct { Display *dpy; } fake;
Display *XtDisplay(Widget w) { return fake.dpy; }
Display *XtDisplayOfObject(Widget w) { return fake.dpy; }
Status XGetWindowAttributes(Display *d, Window w, XWindowAttributes *a)
{
	a->map_state = ((W *)w)->managed ? IsViewable : IsUnmapped;
	return 1;
}
Bool XCheckTypedWindowEvent(Display *d, Window w, int t, XEvent *e) { return False; }
int XDefaultScreen(Display *d) { return 0; }
Pixmap XCreateBitmapFromData(Display *d, Drawable w, const char *b, unsigned int x, unsigned int y)
{
	return 1;
}
XtAppContext XtWidgetToApplicationContext(Widget w) { return NULL; }

/* ------------------------------------------------- what Draw.c provides --- */

unsigned long blackpixel = 1, whitepixel = 2, greenpixel = 3, redpixel = 4;

#define OPS 64
static char area[2][OPS][16]; /* what was drawn since the area was cleared */
static int nops[2];

static void op(int a, const char *s)
{
	if (nops[a] < OPS)
		snprintf(area[a][nops[a]++], sizeof area[a][0], "%s", s);
}
static W *dealer_area, *player_area;
void draw_init(void *d, int scr, W *dealer, W *hint, W *player)
{
	dealer_area = dealer;
	player_area = player;
}
void display_card(int hand, int n, int suit, int name)
{
	char s[32];
	snprintf(s, sizeof s, "%d:%d:%d", n, suit, name);
	op(hand != 0, s);
}
void face_down(int hand, int n)
{
	char s[32];
	snprintf(s, sizeof s, "%d:back", n);
	op(hand != 0, s);
}
int XClearWindow(Display *d, Window w)
{
	if ((W *)w == dealer_area)
		nops[0] = 0;
	else if ((W *)w == player_area)
		nops[1] = 0;
	return 1;
}
static const char *ranks[] = { "Ace", "Deuce", "Three", "Four", "Five", "Six",
	"Seven", "Eight", "Nine", "Ten", "Jack", "Queen", "King" };
const char *rank_name(int r) { return ranks[r]; }

/* ---------------------------------------------------------------- setup --- */

static long seed, actions;
static int opt_bankroll = 200, opt_decks = 1, opt_betunit = 1, opt_adjust = 0, opt_auto = 0;

/* xblackjack seeds rand() with time(NULL). */
time_t time(time_t *t)
{
	if (t)
		*t = seed;
	return seed;
}

Widget XtInitialize(const char *n, const char *c, XrmOptionDescRec *o, Cardinal no, int *argc, char **argv)
{
	static Screen screen;
	static Visual visual;
	_XPrivDisplay d = calloc(1, 4096);
	visual.map_entries = 256;
	screen.root_visual = &visual;
	d->screens = &screen;
	d->default_screen = 0;
	fake.dpy = (Display *)d;
	return (Widget)make("root", NULL);
}

void XtGetApplicationResources(Widget w, XtPointer base, XtResourceList r, Cardinal n, ArgList a, Cardinal na)
{
	/* Resource order in Main.c: bankroll, betUnit, adjustBetUnit, decks. */
	char *b = base;
	*(int *)(b + r[0].resource_offset) = opt_bankroll;
	*(int *)(b + r[1].resource_offset) = opt_betunit;
	*(Boolean *)(b + r[2].resource_offset) = opt_adjust;
	*(int *)(b + r[3].resource_offset) = opt_decks;
}

/* ----------------------------------------------------------- the driver --- */

static unsigned long rs;
static int rnd(int n) /* not rand(): that one belongs to the shuffle */
{
	rs ^= rs << 13;
	rs ^= rs >> 7;
	rs ^= rs << 17;
	return (int)((rs >> 3) % (unsigned long)n);
}

static void json_string(const char *s)
{
	putchar('"');
	for (; s && *s; s++) {
		if (*s == '"' || *s == '\\')
			putchar('\\');
		if (*s == '\n') {
			printf("\\n");
			continue;
		}
		putchar(*s);
	}
	putchar('"');
}

static void field(const char *key, const char *widget)
{
	printf(",\"%s\":", key);
	json_string(find(widget)->label);
}

static void dialog(const char *key, const char *widget)
{
	W *w = find(widget);
	printf(",\"%s\":", key);
	if (w->managed)
		json_string(w->message ? w->message : "");
	else
		printf("null");
}

static const char *const tables[] = { "Split", "Double", "Soft", "Hard" };

static void state(const char *action)
{
	int a, i, t;
	char name[64];
	printf("{\"a\":");
	json_string(action);
	field("msg", "StatusPushButton");
	field("hint", "HintMsgLabel");
	field("have", "YouHaveLabelValue");
	field("won", "WonLabelValue");
	field("wonp", "WonLabelPercent");
	field("lost", "LostLabelValue");
	field("lostp", "LostLabelPercent");
	field("push", "PushedLabelValue");
	field("pushp", "PushedLabelPercent");
	printf(",\"sens\":[%d,%d,%d,%d]", find("SplitPushButton")->sensitive,
	       find("DoublePushButton")->sensitive, find("HitPushButton")->sensitive,
	       find("StandPushButton")->sensitive);
	printf(",\"focus\":");
	json_string(focus ? focus->name : "");
	printf(",\"bet\":[%d,%d]", find("YourBetScale")->value, find("YourBetScale")->maximum);
	printf(",\"ins\":");
	{
		W *q = find("InsuranceQuestionDialog");
		if (q->managed)
			printf("%s", q->def == q->child[XmDIALOG_OK_BUTTON & 7] ? "\"yes\"" : "\"no\"");
		else
			printf("null");
	}
	dialog("pay", "PayoffSplitDialog");
	dialog("shuffle", "ShuffleDialog");
	printf(",\"timer\":%d", pending != NULL);
	for (a = 0; a < 2; a++) {
		printf(",\"%s\":[", a ? "player" : "dealer");
		for (i = 0; i < nops[a]; i++) {
			printf("%s", i ? "," : "");
			json_string(area[a][i]);
		}
		printf("]");
	}
	printf(",\"table\":");
	for (t = 0; t < 4; t++) {
		snprintf(name, sizeof name, "%sStrategyDialog", tables[t]);
		if (find(name)->managed)
			break;
	}
	if (t == 4)
		printf("null");
	else {
		W *tab;
		int first = 1;
		snprintf(name, sizeof name, "%sStrategyTable", tables[t]);
		tab = find(name);
		printf("{\"name\":\"%s\",\"cells\":[", tables[t]);
		for (i = 0; i < nall; i++) {
			W *c = all[i];
			if (c->parent != tab)
				continue;
			printf("%s[", first ? "" : ",");
			first = 0;
			json_string(strchr(c->name, '-') + 1);
			putchar(',');
			json_string(c->label);
			printf(",%ld,%ld,%d]", c->fg, c->bg, c->sensitive);
		}
		printf("]}");
	}
	printf("}\n");
}

static int splits; /* in this round, to stay within the original's arrays */

/* The shuffle dialog gets the focus once the callback that raised it is over. */
static int shuffle_seen;
static void settle(void)
{
	W *s = find("ShuffleDialog");
	if (s->managed && !shuffle_seen) {
		shuffle_seen = 1;
		call(s, XmNfocusCallback, NULL);
	}
}

static void press(const char *button)
{
	W *w = find(button);
	call(w, XmNactivateCallback, NULL);
}

static void bet(int amount)
{
	XmScaleCallbackStruct s;
	W *w = find("YourBetScale");
	memset(&s, 0, sizeof s);
	s.reason = XmCR_VALUE_CHANGED;
	s.value = amount;
	w->value = amount;
	splits = 0;
	call(w, XmNvalueChangedCallback, &s);
}

static void autoplay(int ms)
{
	XmScaleCallbackStruct s;
	memset(&s, 0, sizeof s);
	s.value = ms;
	call(find("AutoplayScale"), XmNvalueChangedCallback, &s);
}

static void drive(void)
{
	long step;
	char action[32];
	W *shuffle = find("ShuffleDialog"), *ins = find("InsuranceQuestionDialog"),
	  *pay = find("PayoffSplitDialog");
	W *split = find("SplitPushButton"), *dbl = find("DoublePushButton"),
	  *hit = find("HitPushButton"), *stand = find("StandPushButton");

	printf("{\"seed\":%ld,\"bankroll\":%d,\"decks\":%d,\"betUnit\":%d,\"adjustBetUnit\":%s}\n",
	       seed, opt_bankroll, opt_decks, opt_betunit, opt_adjust ? "true" : "false");
	state("start");
	for (step = 0; step < actions; step++) {
		if (shuffle->managed) {
			strcpy(action, "shuffled");
			shuffle->managed = 0;
			shuffle_seen = 0;
		} else if (pay->managed) {
			strcpy(action, "paid");
			pay->managed = 0;
			call(pay, XmNokCallback, NULL);
		} else if (pending && (opt_auto > 1 || rnd(12))) {
			XtTimerCallbackProc p = pending;
			XtIntervalId id = 1;
			strcpy(action, "tick");
			pending = NULL;
			p(NULL, &id);
		} else if (ins->managed) {
			if (rnd(6) == 0) {
				strcpy(action, "hint");
				press("StatusPushButton");
			} else {
				int yes = rnd(2);
				strcpy(action, yes ? "yes" : "no");
				ins->managed = 0;
				call(ins, yes ? XmNokCallback : XmNcancelCallback, NULL);
			}
		} else if (opt_auto && !pending && (opt_auto > 1 || rnd(6) == 0)) {
			strcpy(action, "auto");
			autoplay(60);
		} else if (rnd(4) == 0) {
			strcpy(action, "hint");
			press("StatusPushButton");
		} else if (!stand->sensitive) { /* a bet is due */
			W *scale = find("YourBetScale");
			int max = scale->maximum, amount;
			if (rnd(2))
				amount = scale->value;
			else if (rnd(8) == 0)
				amount = max;
			else
				amount = 1 + rnd(max > 20 ? 20 : (max > 0 ? max : 1));
			snprintf(action, sizeof action, "bet %d", amount);
			bet(amount);
		} else {
			int r = rnd(100);
			if (split->sensitive && splits < 3 && r < 70) {
				strcpy(action, "split");
				splits++;
				press("SplitPushButton");
			} else if (dbl->sensitive && r < 80) {
				strcpy(action, "double");
				press("DoublePushButton");
			} else if (rnd(100) < 55) {
				strcpy(action, "hit");
				press("HitPushButton");
			} else {
				strcpy(action, "stand");
				press("StandPushButton");
			}
		}
		settle();
		state(action);
	}
	exit(0);
}

void XtMainLoop(void) { drive(); }

extern int xbj_main();

int main(int argc, char **argv)
{
	int i;
	static char *av[] = { "xblackjack", NULL };
	int ac = 1;
	if (argc < 3) {
		fprintf(stderr, "usage: harness SEED ACTIONS [name=value ...]\n");
		return 1;
	}
	seed = atol(argv[1]);
	actions = atol(argv[2]);
	for (i = 3; i < argc; i++) {
		sscanf(argv[i], "bankroll=%d", &opt_bankroll);
		sscanf(argv[i], "decks=%d", &opt_decks);
		sscanf(argv[i], "betunit=%d", &opt_betunit);
		sscanf(argv[i], "adjust=%d", &opt_adjust);
		sscanf(argv[i], "autoplay=%d", &opt_auto);
	}
	rs = 0x9e3779b97f4a7c15UL ^ (unsigned long)seed;
	xbj_main(ac, av);
	return 0;
}
