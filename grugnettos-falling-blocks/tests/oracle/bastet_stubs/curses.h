/* Stand-in: the oracle draws nothing. */
#pragma once
#define COLOR_PAIR(n) (n)
static inline int mvprintw(int, int, const char *, ...) { return 0; }
