// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The calls of curses that nPush makes, on a screen of 80 by 24 cells in
// memory. getch() writes the screen out and reads the next input from the
// standard input, as words:
//   U D L R     arrows             E  Enter      T  Tab
//   P<y>,<x>    left button down   V<y>,<x>  left button up
//   any other single character     that key
// With NPUSH_LOG set, every drawing call is also written there, so that
// replay.py can make the same calls on the real ncurses.

#include "ncurses.h"
#include <cstdarg>
#include <cstdio>
#include <cstdlib>
#include <cstring>

void *stdscr;
static int chars[24][80], attrs[24][80], cy, cx, attr, frame;
static MEVENT mouse;
static FILE *log_file;

#define LOG(...) do { if (log_file) fprintf(log_file, __VA_ARGS__); } while (0)

static void wipe() {
    for (int y = 0; y < 24; y++)
        for (int x = 0; x < 80; x++) { chars[y][x] = ' '; attrs[y][x] = 0; }
    cy = cx = 0;
}

static int put_move(int y, int x) {
    if (y < 0 || y >= 24 || x < 0 || x >= 80) return -1;
    cy = y; cx = x;
    return 0;
}

static void put(int c) {
    if (c == '\n') {
        for (int x = cx; x < 80; x++) { chars[cy][x] = ' '; attrs[cy][x] = 0; }
        if (cy < 23) { cy++; cx = 0; }
        return;
    }
    chars[cy][cx] = c;
    attrs[cy][cx] = attr;
    if (cx < 79) cx++;
    else if (cy < 23) { cy++; cx = 0; }
}

void *initscr() {
    const char *name = getenv("NPUSH_LOG");
    if (name) log_file = fopen(name, "w");
    wipe();
    stdscr = chars;
    return stdscr;
}
int endwin() { if (log_file) fflush(log_file); return 0; }
int start_color() { return 0; }
int cbreak() { return 0; }
int noecho() { return 0; }
int keypad(void *, int) { return 0; }
int init_pair(int, int, int) { return 0; }
int refresh() { return 0; }
int attrset(int a) { LOG("A %d\n", a); attr = a; return 0; }
int color_set(int pair, void *) { LOG("C %d\n", pair); attr = (attr & 3) | (pair << 2); return 0; }
int move(int y, int x) { LOG("M %d %d\n", y, x); return put_move(y, x); }
int addch(int c) { LOG("a %d\n", c); put(c); return 0; }
int mvaddch(int y, int x, int c) { LOG("W %d %d %d\n", y, x, c); if (put_move(y, x)) return -1; put(c); return 0; }

static void print(const char *op, int y, int x, const char *format, va_list list, bool at) {
    char text[1024];
    vsnprintf(text, sizeof text, format, list);
    if (log_file) {
        fprintf(log_file, at ? "%s %d %d " : "%s ", op, y, x);
        for (const char *p = text; *p; p++) fprintf(log_file, "%02x", (unsigned char)*p);
        fprintf(log_file, "\n");
    }
    if (at && put_move(y, x)) return;
    for (const char *p = text; *p; p++) put((unsigned char)*p);
}
int printw(const char *format, ...) {
    va_list list; va_start(list, format); print("S", 0, 0, format, list, false); va_end(list); return 0;
}
int mvprintw(int y, int x, const char *format, ...) {
    va_list list; va_start(list, format); print("V", y, x, format, list, true); va_end(list); return 0;
}

int erase() { LOG("E\n"); wipe(); return 0; }
int clear() { return erase(); }
mmask_t mousemask(mmask_t m, mmask_t *) { return m; }
int getmouse(MEVENT *event) { *event = mouse; return 0; }

static void utf8(int c) {
    if (c < 0x80) { putchar(c); return; }
    putchar(0xE0 | (c >> 12)); putchar(0x80 | ((c >> 6) & 63)); putchar(0x80 | (c & 63));
}

int getch() {
    LOG("G\n");
    printf("--- frame %d\n", frame++);
    for (int y = 0; y < 24; y++) { for (int x = 0; x < 80; x++) utf8(chars[y][x]); putchar('\n'); }
    for (int y = 0; y < 24; y++) { for (int x = 0; x < 80; x++) putchar('0' + attrs[y][x]); putchar('\n'); }
    printf("cursor %d %d\n", cy, cx);

    char word[32];
    if (scanf("%31s", word) != 1) { if (log_file) fclose(log_file); exit(0); }
    if (word[0] == 'P' || word[0] == 'V') {
        int y, x;
        if (sscanf(word + 1, "%d,%d", &y, &x) == 2) {
            mouse.y = y; mouse.x = x;
            mouse.bstate = word[0] == 'P' ? BUTTON1_PRESSED : BUTTON1_RELEASED;
            return KEY_MOUSE;
        }
    }
    if (word[1]) exit(2);
    switch (word[0]) {
        case 'U': return KEY_UP;
        case 'D': return KEY_DOWN;
        case 'L': return KEY_LEFT;
        case 'R': return KEY_RIGHT;
        case 'E': return '\n';
        case 'T': return '\t';
        default: return (unsigned char)word[0];
    }
}
