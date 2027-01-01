/* SPDX-FileCopyrightText: 2026 Libre Arcade contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Drives the unchanged XRot 2.0.0 and prints what it computes and draws, one
 * JSON object per line. The original's functions are called as they are; only
 * main() is renamed at compile time and the timer is replaced by a loop.
 * Reads commands from standard input:
 *   run <name> <seed> <course> <ticks> <events>   then <events> lines "tick key down"
 *   screens
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <X11/Xlib.h>
#include <X11/Xutil.h>
#include <X11/keysym.h>
#include <X11/xpm.h>

#include "xrot.h"
#include "xwin.h"
#include "record.h"
#include "pixmap/title.xpm"

extern Display *dp;
extern Window win;
extern GC copyGC, blackGC, keysGC, fadeGC;
extern char *image[2];
extern int dbl_buf, shm;
extern int escape, restart, num_state;
extern Pixmap fade[25];
extern unsigned long black_pixel;
extern Pixmap p_ball[2];
extern GC ballGC[2][2];
extern int ball_x, ball_y, ball_w, ball_h;
extern int deg, loc_x, loc_y, sx, sy, vx, vy, goalf, ball_type, select_course;
extern int soft_key;
extern char *bdata;

void init_table(void);
void init_X(void);
int pre_ac(void);
void movex(void);
void screen(void);
void key_check(XKeyEvent ev);
void draw_mesg(void);
void draw_cst(void);
void set_cs_state(void);
int keycheck3(XKeyEvent ev);
void draw_result(int high, int time);
void free_xres(void);

/* title.c */
extern char *tdata;
extern int torg_x, torg_y, t_oy;
void screen_title(int d, double r);
void ti_draw(void);
void set_col(int c);
extern unsigned long tipix[4];
extern unsigned short grad[64];
extern XFontStruct *fn2;

static unsigned int crc_table[256];

static unsigned int crc(const unsigned int *pixels, size_t n, unsigned int mask)
{
    unsigned int c = 0xffffffffu;
    size_t i;
    int k;
    for (i = 0; i < n; i++) {
        unsigned int p = pixels[i] & mask;
        for (k = 0; k < 4; k++, p >>= 8)
            c = crc_table[(c ^ p) & 0xff] ^ (c >> 8);
    }
    return c ^ 0xffffffffu;
}

static unsigned int window_crc(void)
{
    XImage *im;
    unsigned int c;
    XSync(dp, False);
    im = XGetImage(dp, win, 0, 0, WWIDTH, WHEIGHT, AllPlanes, ZPixmap);
    c = crc((unsigned int *)im->data, WWIDTH * WHEIGHT, 0xffffff);
    if (getenv("DUMP")) {
        static int n;
        char path[512];
        FILE *f;
        snprintf(path, sizeof path, "%s/win%02d.raw", getenv("DUMP"), n++);
        f = fopen(path, "wb");
        fwrite(im->data, 4, WWIDTH * WHEIGHT, f);
        fclose(f);
    }
    XDestroyImage(im);
    return c;
}

static XKeyEvent key_event(KeySym sym, int down)
{
    XKeyEvent e;
    memset(&e, 0, sizeof e);
    e.type = down ? KeyPress : KeyRelease;
    e.display = dp;
    e.window = win;
    e.keycode = XKeysymToKeycode(dp, sym);
    return e;
}

static KeySym sym_of(const char *name)
{
    if (!strcmp(name, "left")) return XK_Left;
    if (!strcmp(name, "right")) return XK_Right;
    if (!strcmp(name, "up")) return XK_Up;
    if (!strcmp(name, "down")) return XK_Down;
    if (!strcmp(name, "space")) return XK_space;
    if (!strcmp(name, "enter")) return XK_Return;
    return XK_Escape;
}

static void run(const char *name_, unsigned seed, int course, int ticks, int n)
{
    static int at[20000], down[20000];
    static char which[20000][8];
    int i, t, e = 0;

    for (i = 0; i < n; i++)
        if (scanf("%d %7s %d", &at[i], which[i], &down[i]) != 3)
            exit(2);
    srand(seed);
    select_course = course;
    restart = 0;
    pre_ac();
    printf("{\"run\":\"%s\",\"course\":%u,\"back\":%u,\"start\":[%d,%d,%d,%d],\"win\":%u,\"states\":[",
           name_, crc((unsigned int *)bdata, 1024 * 1024, 0xffffff),
           crc((unsigned int *)image[1 - dbl_buf], 200 * 200, 0xffffff), deg, loc_x, loc_y, ball_type,
           window_crc());
    for (t = 0; t < ticks; t++) {
        for (; e < n && at[e] == t; e++)
            key_check(key_event(sym_of(which[e]), down[e]));
        if (goalf || escape || restart)
            break;
        movex();
        screen();
        printf("%s[%d,%d,%d,%d,%d,%d,%d,%u]", t ? "," : "", deg, loc_x, loc_y, vx, vy, sx, sy,
               crc((unsigned int *)image[1 - dbl_buf], 200 * 200, 0xffffff));
    }
    printf("],\"goal\":%d,\"end\":%u}\n", goalf, window_crc());
    fflush(stdout);
    free_xres();
}

static void shot(const char *name_)
{
    printf("{\"screen\":\"%s\",\"win\":%u}\n", name_, window_crc());
}

static void screens(void)
{
    static const int frames[] = {0, 1, 7, 33, 63, 64, 90, 127};
    Pixmap pm;
    XImage *im;
    XpmAttributes attr;
    XColor green;
    double r, d;
    int i, j, k, dt;

    attr.valuemask = XpmColormap;
    attr.colormap = DefaultColormap(dp, DefaultScreen(dp));
    XpmCreatePixmapFromData(dp, win, title_xpm, &pm, NULL, &attr);
    im = XGetImage(dp, pm, 0, 0, 200, 100, AllPlanes, ZPixmap);
    tdata = im->data;
    torg_x = (WWIDTH - 200) / 2;
    torg_y = (WHEIGHT - 200) / 2;
    t_oy = 50 << 7;

    /* the rotation and the growth of title() */
    XClearWindow(dp, win);
    d = (5.0 - (1.0 / 3.0)) / (2 * DEG);
    r = 1.0 / 3.0;
    k = 0;
    for (j = 0; j < 2; j++)
        for (i = 0; i < DEG; i++) {
            r += d;
            screen_title(i, 1.0 / r);
            if (k < 8 && j * DEG + i == frames[k]) {
                char label[32];
                snprintf(label, sizeof label, "spin%d", frames[k++]);
                shot(label);
            }
        }
    r += 2 * d;
    d = (r - (200.0 / 200)) / 50.0;
    dt = (50.0 - (0.0)) * 128 / 50;
    for (i = 0; i < 50; i++) {
        r -= d;
        t_oy = t_oy + dt;
        screen_title(0, 1.0 / r);
        if (i == 0 || i == 20 || i == 49) {
            char label[32];
            snprintf(label, sizeof label, "grow%d", i);
            shot(label);
        }
    }

    set_col(1);
    ti_draw();
    shot("title");
    set_col(0);
    ti_draw();
    shot("titleBlink");

    green.flags = DoRed | DoGreen | DoBlue;
    green.red = 0;
    green.blue = 0;
    green.green = grad[40];
    XAllocColor(dp, DefaultColormap(dp, DefaultScreen(dp)), &green);
    XSetForeground(dp, keysGC, green.pixel);
    set_col(1);
    ti_draw();
    {
        const char *s = "Left : rotate anticlockwise";
        XCharStruct o;
        int dir, a, ds;
        XTextExtents(fn2, s, strlen(s), &dir, &a, &ds, &o);
        XDrawString(dp, win, keysGC, (WWIDTH - (o.rbearing - o.lbearing)) / 2 - o.lbearing,
                    125 + fn2->max_bounds.ascent, s, strlen(s));
    }
    shot("keys");

    set_cs_state(); /* as course_select() does first */
    draw_cst();
    shot("select0");
    for (i = 0; i < 3; i++)
        keycheck3(key_event(XK_Down, 1));
    shot("select3");
    for (i = 0; i < 4; i++)
        keycheck3(key_event(XK_Up, 1));
    shot("select6");

    select_course = 3;
    record[2][0] = 1234;
    name[2][0] = "player";
    record[2][1] = 6001;
    name[2][1] = "Grugnetto";
    draw_result(0, 7345);
    shot("result");
    draw_result(2, 6001);
    shot("record");

    /* two steps of the fade of clear_screen() */
    XSetForeground(dp, fadeGC, black_pixel);
    for (i = 0; i < 25; i++) {
        XSetStipple(dp, fadeGC, fade[i]);
        XFillRectangle(dp, win, fadeGC, 0, 0, WWIDTH, WHEIGHT);
        if (i == 0 || i == 12) {
            char label[32];
            snprintf(label, sizeof label, "fade%d", i);
            shot(label);
        }
    }

    /* the end of a course, as goal() draws it, for both balls */
    select_course = 1;
    for (i = 0; i < 2; i++) {
        srand(1 + i * 7);
        restart = 0;
        pre_ac();
        XFillRectangle(dp, win, ballGC[1][ball_type], ball_x, ball_y, ball_w, ball_h);
        num_state = 4;
        draw_mesg();
        shot(i ? "goal1" : "goal0");
        printf("{\"screen\":\"%s\",\"win\":%u}\n", i ? "type1" : "type0", (unsigned)ball_type);
        /* the countdown pictures */
        for (num_state = 0; num_state < 3; num_state++) {
            char label[32];
            draw_mesg();
            snprintf(label, sizeof label, "count%d-%d", i, num_state);
            shot(label);
        }
        free_xres();
    }
}

int main(void)
{
    char cmd[16], label[64];
    unsigned seed;
    int course, ticks, n, i;

    for (i = 0; i < 256; i++) {
        unsigned int c = i;
        int k;
        for (k = 0; k < 8; k++)
            c = c & 1 ? 0xedb88320u ^ (c >> 1) : c >> 1;
        crc_table[i] = c;
    }
    vwidth = vheight = 200;
    shm = 0;
    init_table();
    init_X();
    while (scanf("%15s", cmd) == 1) {
        if (!strcmp(cmd, "screens")) {
            screens();
        } else if (!strcmp(cmd, "run")) {
            if (scanf("%63s %u %d %d %d", label, &seed, &course, &ticks, &n) != 5)
                return 2;
            run(label, seed, course, ticks, n);
        }
    }
    XAutoRepeatOn(dp);
    return 0;
}
