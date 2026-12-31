// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// A stand-in for <ncurses.h>, so that the original npush.cpp compiles unchanged
// into a program without a terminal: see curses.cpp.
#pragma once
typedef unsigned long mmask_t;
typedef struct { short id; int x, y, z; mmask_t bstate; } MEVENT;
extern void *stdscr;
#define TRUE 1
#define KEY_DOWN 0402
#define KEY_UP 0403
#define KEY_LEFT 0404
#define KEY_RIGHT 0405
#define KEY_F(n) (0410 + (n))
#define KEY_ENTER 0527
#define KEY_MOUSE 0631
#define BUTTON1_RELEASED 1
#define BUTTON1_PRESSED 2
#define A_NORMAL 0
#define A_BOLD 1
#define A_REVERSE 2
#define COLOR_BLACK 0
#define COLOR_RED 1
#define COLOR_GREEN 2
#define COLOR_YELLOW 3
#define COLOR_BLUE 4
#define ACS_HLINE 0x2500
#define ACS_VLINE 0x2502
#define ACS_ULCORNER 0x250C
#define ACS_URCORNER 0x2510
#define ACS_LLCORNER 0x2514
#define ACS_LRCORNER 0x2518
#define getmaxyx(w, y, x) ((y) = 24, (x) = 80)
void *initscr(); int endwin(); int start_color(); int cbreak(); int noecho(); int keypad(void *, int);
int init_pair(int, int, int); int attrset(int); int color_set(int, void *); int move(int, int);
int addch(int); int mvaddch(int, int, int); int printw(const char *, ...); int mvprintw(int, int, const char *, ...);
int getch(); int erase(); int clear(); int refresh(); mmask_t mousemask(mmask_t, mmask_t *); int getmouse(MEVENT *);
