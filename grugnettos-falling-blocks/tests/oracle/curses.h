/* SPDX-License-Identifier: GPL-3.0-or-later
 *
 * A stand-in for <curses.h>: the few calls curses.c makes, writing into an
 * 80x24 array instead of a terminal. No curses library is needed.
 */
#include <stdio.h>
#include <time.h>

#define NCURSES_VERSION "oracle"

#define COLOR_BLACK 0
#define COLOR_RED 1
#define COLOR_GREEN 2
#define COLOR_YELLOW 3
#define COLOR_BLUE 4
#define COLOR_MAGENTA 5
#define COLOR_CYAN 6
#define COLOR_WHITE 7

extern int stdscr;
int move(int, int);
int addch(int);
int addstr(const char *);
int printw(const char *, ...);
int clrtoeol(void);
int attrset(int);

/* The colour pair number is the netris.h block type: keep it as it is. */
#define COLOR_PAIR(n) (n)
#define has_colors() 1
#define start_color() 0
#define init_pair(n, f, b) 0
#define standout() 0
#define standend() attrset(0)

#define initscr() 0
#define cbreak() 0
#define noecho() 0
#define refresh() 0
#define touchwin(w) 0
#define endwin() 0
#define tgetent(a, b) 0
#define tgetstr(a, b) 0
