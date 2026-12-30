#include <stdlib.h>
#include <time.h>
/* xblackjack seeds rand() with time(NULL): pin it for reproducible deals. */
time_t time(time_t *t) { time_t v = atol(getenv("XBJ_SEED")); if (t) *t = v; return v; }
